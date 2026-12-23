import { isDeepStrictEqual } from 'node:util';
import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import {
  collectNeeds,
  mealPlanAdoptSchema,
  needsToBuy,
  recipeContentSchema,
  weekdayName,
  type MealEntryDto,
  type MealPlanAdoptInput,
  type MealPlanAdoptResult,
  type RecipeContent,
  type RecipeDto,
  type ShoppingNeed,
} from '@gepurzel/shared';
import type { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CatalogService } from '../shopping/catalog.service';
import { NeedsService } from '../shopping/needs.service';
import { MealSettingsService } from './meal-settings.service';
import { RecipesService } from './recipes.service';

type Tx = Prisma.TransactionClient;
type Choice = { skipped: string[]; included: string[] };
const sameChoice = (a: Choice, b: Choice) =>
  (['skipped', 'included'] as const).every(
    (k) => JSON.stringify([...a[k]].sort()) === JSON.stringify([...b[k]].sort()),
  );

const toDate = (day: string) => new Date(`${day}T00:00:00Z`);
const toDay = (date: Date) => date.toISOString().slice(0, 10);
/** Zwischenplatz beim Tauschen von Tagen (je Haushalt nur ein Gericht am Tag) */
const parked = (index: number) => new Date(Date.UTC(1970, 0, 1 + index));

const include = {
  source: { select: { revision: true, image: { select: { id: true } } } },
  plan: { select: { skipped: true, included: true } },
} as const;
type EntryRow = Prisma.MealEntryGetPayload<{ include: typeof include }>;

function toDto(row: EntryRow): MealEntryDto {
  return {
    id: row.id,
    date: toDay(row.date),
    servings: row.servings,
    recipeId: row.recipeId,
    recipe: recipeContentSchema.parse(row.recipe),
    imageId: row.source?.image?.id ?? null,
    outdated: row.source !== null && row.source.revision > row.recipeRevision,
    shoppingListId: row.shoppingListId,
    skipped: row.plan?.skipped ?? [],
    included: row.plan?.included ?? [],
  };
}

/** Verbindlicher Wochenplan. Entwürfe kennt der Server nicht; sie liegen auf dem Gerät. */
@Injectable()
export class MealPlansService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly recipes: RecipesService,
    private readonly settings: MealSettingsService,
    private readonly shopping: NeedsService,
    private readonly catalog: CatalogService,
  ) {}

  /** Änderungen am Plan eines Haushalts nacheinander: doppeltes Antippen kann nichts doppeln */
  private locked<T>(householdId: string, run: (tx: Tx) => Promise<T>): Promise<T> {
    return this.prisma.$transaction(
      async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`meals:${householdId}`}, 0))`;
        return run(tx);
      },
      { timeout: 30_000, maxWait: 30_000 },
    );
  }

  async list(householdId: string, from: string, to: string): Promise<MealEntryDto[]> {
    const rows = await this.prisma.mealEntry.findMany({
      where: { householdId, date: { gte: toDate(from), lte: toDate(to) } },
      include,
      orderBy: { date: 'asc' },
    });
    return rows.map(toDto);
  }

  async byIds(householdId: string, ids: string[]): Promise<MealEntryDto[]> {
    if (ids.length === 0) return [];
    const rows = await this.prisma.mealEntry.findMany({
      where: { householdId, id: { in: ids } },
      include,
    });
    return rows.map(toDto);
  }

  private async needsOf(
    householdId: string,
    meals: { servings: number; recipe: RecipeContent }[],
    choice: Choice,
  ): Promise<ShoppingNeed[]> {
    const { pantry } = await this.settings.get(householdId);
    return needsToBuy(collectNeeds(meals, this.catalog.index, pantry), choice);
  }

  /**
   * Übernimmt einen Entwurf, auch einen bearbeiteten Plan (`base`): Plan und Einkauf
   * ändern sich zusammen oder gar nicht. Dieselbe Entwurfs-Kennung ein zweites Mal liefert nur
   * das vorhandene Ergebnis. Unveränderte Gerichte behalten Rezeptstand und Einkauf.
   */
  async adopt(
    householdId: string,
    userId: string,
    raw: MealPlanAdoptInput,
  ): Promise<MealPlanAdoptResult> {
    const input = mealPlanAdoptSchema.parse(raw);
    const choice = { skipped: input.skipped, included: input.included };
    return this.locked(householdId, async (tx) => {
      const existing = await tx.mealPlan.findUnique({ where: { id: input.draftId } });
      if (existing) {
        if (existing.householdId !== householdId) {
          throw new ConflictException('Dieser Entwurf wurde bereits verwendet');
        }
        return this.adopted(householdId, input.draftId, choice, tx);
      }
      if (input.shoppingListId) {
        await this.settings.assertList(householdId, input.shoppingListId, tx);
      }
      const base = await tx.mealEntry.findMany({
        where: { householdId, id: { in: input.base } },
        include,
      });
      await this.freeDays(tx, householdId, input);
      await tx.mealPlan.create({
        data: { id: input.draftId, householdId, createdById: userId, ...choice },
      });

      const kept = input.days.flatMap((day) => {
        const entry = base.find((e) => e.id === day.entryId);
        return entry ? [{ day, entry }] : [];
      });
      for (const entry of base) {
        if (kept.some((k) => k.entry.id === entry.id)) continue;
        await this.shopping.release(tx, entry.id);
        await tx.mealEntry.delete({ where: { id: entry.id } });
      }
      await this.keep(tx, { householdId, userId }, kept, input.draftId, input);

      for (const day of input.days) {
        if (kept.some((k) => k.day === day)) continue;
        // Neue Gerichte stehen nur im Plan; in die Bibliothek kommen sie mit `saveRecipe`
        let source: { id: string | null; revision: number; content: RecipeContent };
        if (day.recipeId) {
          source = await this.recipes.get(householdId, day.recipeId);
        } else if (day.recipe) {
          source = { id: null, revision: 1, content: this.recipes.prepare(day.recipe) };
        } else {
          throw new ConflictException(
            'Der Wochenplan wurde inzwischen geändert. Bitte die Bearbeitung neu beginnen.',
          );
        }
        const entry = await tx.mealEntry.create({
          data: {
            householdId,
            planId: input.draftId,
            date: toDate(day.date),
            servings: day.servings,
            recipeId: source.id,
            recipeRevision: source.revision,
            recipe: source.content,
            shoppingListId: input.shoppingListId,
          },
        });
        if (input.shoppingListId) {
          await this.shopping.add(
            tx,
            { householdId, userId, listId: input.shoppingListId, entryId: entry.id },
            await this.needsOf(
              householdId,
              [{ servings: day.servings, recipe: source.content }],
              choice,
            ),
          );
        }
      }
      return this.adopted(householdId, input.draftId, choice, tx);
    });
  }

  /**
   * Geplantes Gericht in die Bibliothek aufnehmen. Steht genau dieses Rezept schon dort, wird es
   * nur verknüpft. Andere Tage mit demselben Gericht gehören danach auch dazu.
   */
  async saveRecipe(householdId: string, userId: string, entryId: string): Promise<RecipeDto> {
    const id = await this.locked(householdId, async (tx) => {
      const entry = await tx.mealEntry.findFirst({ where: { id: entryId, householdId } });
      if (!entry) throw new NotFoundException('Gericht nicht gefunden');
      if (entry.recipeId) return entry.recipeId;
      const content = recipeContentSchema.parse(entry.recipe);
      const same = (json: Prisma.JsonValue) => {
        const other = recipeContentSchema.safeParse(json);
        return other.success && isDeepStrictEqual(other.data, content);
      };
      const known = await tx.recipe.findMany({ where: { householdId, title: content.title } });
      const recipe =
        known.find((r) => same(r.content)) ??
        (await this.recipes.create(householdId, userId, content, tx));
      const unsaved = await tx.mealEntry.findMany({ where: { householdId, recipeId: null } });
      await tx.mealEntry.updateMany({
        where: { id: { in: unsaved.filter((e) => same(e.recipe)).map((e) => e.id) } },
        data: { recipeId: recipe.id, recipeRevision: recipe.revision },
      });
      return recipe.id;
    });
    return this.recipes.get(householdId, id);
  }

  private async adopted(
    householdId: string,
    planId: string,
    choice: Choice,
    tx: Tx,
  ): Promise<MealPlanAdoptResult> {
    const rows = await tx.mealEntry.findMany({
      where: { householdId, planId },
      include,
      orderBy: { date: 'asc' },
    });
    const entries = rows.map(toDto);
    const shoppingListId = entries.find((e) => e.shoppingListId)?.shoppingListId ?? null;
    const needs = shoppingListId ? await this.needsOf(householdId, entries, choice) : [];
    return { entries, shoppingListId, shoppingCount: new Set(needs.map((n) => n.key)).size };
  }

  /** Schon übernommene Gerichte: nur anfassen, was sich geändert hat */
  private async keep(
    tx: Tx,
    who: { householdId: string; userId: string },
    kept: { day: { date: string; servings: number }; entry: EntryRow }[],
    planId: string,
    input: Choice & { shoppingListId: string | null; moveShopping: boolean },
  ): Promise<void> {
    const moved = kept.filter(({ day, entry }) => day.date !== toDay(entry.date));
    for (const [index, { entry }] of moved.entries()) {
      await tx.mealEntry.update({ where: { id: entry.id }, data: { date: parked(index) } });
    }
    for (const { day, entry } of kept) {
      const listId = input.moveShopping ? input.shoppingListId : entry.shoppingListId;
      await tx.mealEntry.update({
        where: { id: entry.id },
        data: { date: toDate(day.date), servings: day.servings, planId, shoppingListId: listId },
      });
      const same =
        day.servings === entry.servings &&
        listId === entry.shoppingListId &&
        sameChoice(entry.plan ?? { skipped: [], included: [] }, input);
      if (same) continue;
      if (!listId) {
        await this.shopping.release(tx, entry.id);
        continue;
      }
      const recipe = recipeContentSchema.parse(entry.recipe);
      await this.shopping.replace(
        tx,
        { ...who, listId, entryId: entry.id },
        await this.needsOf(who.householdId, [{ servings: day.servings, recipe }], input),
      );
    }
  }

  /** Von anderen Gerichten belegte Tage frei machen oder nachfragen lassen */
  private async freeDays(
    tx: Tx,
    householdId: string,
    { days, base, replace }: { days: { date: string }[]; base: string[]; replace: boolean },
  ): Promise<void> {
    const taken = await tx.mealEntry.findMany({
      where: {
        householdId,
        date: { in: days.map((d) => toDate(d.date)) },
        id: { notIn: base },
      },
      orderBy: { date: 'asc' },
    });
    if (taken.length === 0) return;
    if (!replace) {
      const names = taken.map((e) => weekdayName(toDay(e.date))).join(', ');
      throw new ConflictException({
        message: `Für ${names} ist schon etwas geplant. Soll es ersetzt werden?`,
        code: 'days_taken',
      });
    }
    for (const entry of taken) {
      await this.shopping.release(tx, entry.id);
      await tx.mealEntry.delete({ where: { id: entry.id } });
    }
  }
}
