import { Injectable, NotFoundException } from '@nestjs/common';
import {
  articleKey,
  averageStars,
  collectNeeds,
  identifyIngredient,
  needsToBuy,
  normalizeSteps,
  recipeContentSchema,
  recipeMinutes,
  type RecipeContent,
  type RecipeContentInput,
  type RecipeDto,
  type RecipeShoppingInput,
  type RecipeSummaryDto,
  type ShoppingAddResult,
} from '@gepurzel/shared';
import type { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CatalogService } from '../shopping/catalog.service';
import { NeedsService } from '../shopping/needs.service';
import { MealSettingsService } from './meal-settings.service';
import { RecipeImagesService } from './recipe-images.service';

type RecipeRow = {
  id: string;
  title: string;
  content: Prisma.JsonValue;
  revision: number;
  updatedAt: Date;
  image: { id: string } | null;
  ratings: { userId: string; stars: number }[];
};
const related = {
  image: { select: { id: true } },
  ratings: { select: { userId: true, stars: true } },
} as const;

/** Gemeinsame Rezeptbibliothek des Haushalts */
@Injectable()
export class RecipesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly catalog: CatalogService,
    private readonly images: RecipeImagesService,
    private readonly needs: NeedsService,
    private readonly settings: MealSettingsService,
  ) {}

  /** Prüft ein Rezept, ordnet Zutaten dem Katalog zu und bereinigt die Verweise */
  prepare(raw: RecipeContentInput): RecipeContent {
    const recipe = recipeContentSchema.parse(raw);
    return recipeContentSchema.parse({
      ...recipe,
      ingredients: recipe.ingredients.map((i) => ({
        ...i,
        articleId: identifyIngredient(i.name, this.catalog.index).article?.id ?? null,
      })),
      steps: normalizeSteps(recipe.steps),
    });
  }

  private toDto(row: RecipeRow): RecipeDto {
    return {
      id: row.id,
      content: recipeContentSchema.parse(row.content),
      imageId: row.image?.id ?? null,
      imageJob: this.images.job(row.id),
      ratings: row.ratings,
      revision: row.revision,
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  async list(householdId: string): Promise<RecipeSummaryDto[]> {
    const rows = await this.prisma.recipe.findMany({
      where: { householdId },
      include: related,
      orderBy: { title: 'asc' },
    });
    return rows.map((row) => {
      const content = recipeContentSchema.parse(row.content);
      return {
        id: row.id,
        title: content.title,
        description: content.description,
        servings: content.servings,
        minutes: recipeMinutes(content),
        kcalPerServing: content.kcalPerServing,
        diet: content.diet,
        imageId: row.image?.id ?? null,
        rating: averageStars(row.ratings),
        ingredientNames: content.ingredients.map((i) => i.name),
      };
    });
  }

  /** Suche nach Name, Beschreibung oder Zutat; alle Wörter müssen vorkommen */
  async search(householdId: string, query: string): Promise<RecipeSummaryDto[]> {
    const words = query.split(/\s+/).map(articleKey).filter(Boolean);
    return (await this.list(householdId)).filter((r) => {
      const text = [r.title, r.description ?? '', ...r.ingredientNames].map(articleKey).join(' ');
      return words.every((w) => text.includes(w));
    });
  }

  async get(householdId: string, id: string): Promise<RecipeDto> {
    const row = await this.prisma.recipe.findFirst({
      where: { id, householdId },
      include: related,
    });
    if (!row) throw new NotFoundException('Rezept nicht gefunden');
    return this.toDto(row);
  }

  async byIds(householdId: string, ids: string[]): Promise<RecipeDto[]> {
    if (ids.length === 0) return [];
    const rows = await this.prisma.recipe.findMany({
      where: { householdId, id: { in: ids } },
      include: related,
    });
    return rows.map((row) => this.toDto(row));
  }

  async create(
    householdId: string,
    userId: string,
    raw: RecipeContentInput,
    db: Prisma.TransactionClient = this.prisma,
  ): Promise<RecipeDto> {
    const content = this.prepare(raw);
    const row = await db.recipe.create({
      data: { householdId, createdById: userId, title: content.title, content },
      include: related,
    });
    return this.toDto(row);
  }

  /** Sterne einer Person setzen oder (null) zurücknehmen; der Rezeptstand bleibt derselbe */
  async rate(
    householdId: string,
    userId: string,
    recipeId: string,
    stars: number | null,
  ): Promise<RecipeDto> {
    await this.get(householdId, recipeId);
    if (stars === null) {
      await this.prisma.recipeRating.deleteMany({ where: { recipeId, userId } });
    } else {
      await this.prisma.recipeRating.upsert({
        where: { recipeId_userId: { recipeId, userId } },
        create: { recipeId, userId, stars },
        update: { stars },
      });
    }
    return this.get(householdId, recipeId);
  }

  /** Geplante und vergangene Wochen behalten ihren Stand (Kopie im Wochenplan) */
  async update(householdId: string, id: string, raw: RecipeContentInput): Promise<RecipeDto> {
    await this.get(householdId, id);
    const content = this.prepare(raw);
    const row = await this.prisma.recipe.update({
      where: { id },
      data: { title: content.title, content, revision: { increment: 1 } },
      include: related,
    });
    return this.toDto(row);
  }

  async duplicate(householdId: string, userId: string, id: string): Promise<RecipeDto> {
    const { content } = await this.get(householdId, id);
    const title = `${content.title.slice(0, 150)} (Kopie)`;
    const copy = await this.create(householdId, userId, { ...content, title });
    await this.images.copy(id, copy.id);
    return this.get(householdId, copy.id);
  }

  async remove(householdId: string, id: string): Promise<void> {
    const { count } = await this.prisma.recipe.deleteMany({ where: { id, householdId } });
    if (!count) throw new NotFoundException('Rezept nicht gefunden');
  }

  /** Zutaten für die gewünschten Portionen auf eine Einkaufsliste, ohne übliche Vorräte */
  async shop(
    householdId: string,
    userId: string,
    id: string,
    input: RecipeShoppingInput,
  ): Promise<ShoppingAddResult> {
    const { content } = await this.get(householdId, id);
    const { pantry } = await this.settings.get(householdId);
    const needs = needsToBuy(
      collectNeeds([{ servings: input.servings, recipe: content }], this.catalog.index, pantry),
      { skipped: [], included: [] },
    );
    const added = await this.prisma.$transaction(
      async (tx) => {
        await this.settings.assertList(householdId, input.listId, tx);
        return this.needs.add(
          tx,
          { householdId, userId, listId: input.listId, entryId: null },
          needs,
        );
      },
      { timeout: 20_000 },
    );
    return { listId: input.listId, added };
  }
}
