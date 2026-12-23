import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import {
  ingredientQuantity,
  isoWeekday,
  portionFactor,
  MAX_STARS,
  recipeDiets,
  recipeMinutes,
  shiftDay,
  stepText,
  weekdayName,
  type DraftDay,
  type MealDraft,
} from '@gepurzel/shared';
import { MealPlansService } from '../../meals/meal-plans.service';
import { MealSettingsService } from '../../meals/meal-settings.service';
import { RecipeAiService } from '../../meals/recipe-ai.service';
import { RecipesService } from '../../meals/recipes.service';
import { ListsService } from '../../shopping/lists.service';
import { dayParam, idParam } from './tool-helpers';
import { defineTool, ToolError, type ToolContext, type ToolSet } from './tool.types';

const servingsParam = z.int().min(1).max(24);

/**
 * Rezepte und Wochenplan. Der Assistent liest den Plan und macht Vorschläge; verbindlich wird
 * ein Vorschlag erst, wenn die Person den Entwurf in der App übernimmt.
 */
@Injectable()
export class MealTools implements ToolSet {
  constructor(
    private readonly recipes: RecipesService,
    private readonly plans: MealPlansService,
    private readonly settings: MealSettingsService,
    private readonly ai: RecipeAiService,
    private readonly lists: ListsService,
  ) {}

  private async draft(ctx: ToolContext, wishes: string, days: DraftDay[]): Promise<MealDraft> {
    const [{ shoppingListId }, lists] = await Promise.all([
      this.settings.get(ctx.householdId),
      this.lists.list(ctx.householdId),
    ]);
    const dates = days.map((d) => d.date).sort();
    return {
      id: randomUUID(),
      from: dates[0]!,
      to: dates.at(-1)!,
      shoppingListId: shoppingListId ?? lists[0]?.id ?? null,
      wishes,
      days,
      skipped: [],
      included: [],
    };
  }

  tools() {
    return [
      defineTool({
        name: 'get_meal_plan',
        description:
          'Geplante Gerichte eines Zeitraums (höchstens 31 Tage). Für „Was gibt es heute zu essen?“ from und to auf heute setzen.',
        parameters: z.strictObject({ from: dayParam, to: dayParam }),
        kind: 'read',
        affects: [],
        execute: async ({ from, to }, ctx) => {
          if (to < from || shiftDay(from, 31) < to) throw new ToolError('Ungültiger Zeitraum.');
          const entries = await this.plans.list(ctx.householdId, from, to);
          return {
            data: {
              meals: entries.map((e) => ({
                date: e.date,
                weekday: weekdayName(e.date),
                title: e.recipe.title,
                servings: e.servings,
                minutes: recipeMinutes(e.recipe),
                recipe_id: e.recipeId,
              })),
            },
          };
        },
      }),

      defineTool({
        name: 'search_recipes',
        description:
          'Gespeicherte Rezepte nach Name oder Zutat suchen, z. B. "Hähnchen". null = alle.',
        parameters: z.strictObject({ query: z.string().max(100).nullable() }),
        kind: 'read',
        affects: [],
        execute: async ({ query }, ctx) => {
          const found = await this.recipes.search(ctx.householdId, query ?? '');
          return {
            data: {
              total: found.length,
              recipes: found.slice(0, 40).map((r) => ({
                id: r.id,
                title: r.title,
                minutes: r.minutes,
                diet: r.diet && recipeDiets[r.diet],
                stars: r.rating && Math.round(r.rating * 10) / 10,
              })),
            },
          };
        },
      }),

      defineTool({
        name: 'get_recipe',
        description: 'Ein gespeichertes Rezept mit Zutaten und Zubereitung für die Portionszahl.',
        parameters: z.strictObject({
          recipe_id: idParam('des Rezepts'),
          servings: servingsParam.nullable().describe('null = Portionen des Rezepts'),
        }),
        kind: 'read',
        affects: [],
        execute: async (p, ctx) => {
          const { content } = await this.recipes.get(ctx.householdId, p.recipe_id);
          const servings = p.servings ?? content.servings;
          const factor = portionFactor(servings, content.servings);
          return {
            data: {
              title: content.title,
              servings,
              minutes: recipeMinutes(content),
              ingredients: content.ingredients.map((i) =>
                [ingredientQuantity(i, factor), i.name, i.note].filter(Boolean).join(' '),
              ),
              steps: content.steps.map((s) => stepText(s, content.ingredients, factor)),
            },
          };
        },
      }),

      defineTool({
        name: 'rate_recipe',
        description:
          'Ein gespeichertes Rezept für die angemeldete Person mit 1 bis 5 Sternen bewerten.',
        parameters: z.strictObject({
          recipe_id: idParam('des Rezepts'),
          stars: z.number().int().min(1).max(MAX_STARS),
        }),
        kind: 'write',
        affects: ['recipes'],
        execute: async (p, ctx) => {
          const { id, content } = await this.recipes.rate(
            ctx.householdId,
            ctx.userId,
            p.recipe_id,
            p.stars,
          );
          return {
            data: { id, title: content.title, stars: p.stars },
            label: `„${content.title}“ mit ${p.stars} von ${MAX_STARS} Sternen bewertet`,
            references: [{ type: 'recipe', id, action: 'updated', title: content.title }],
          };
        },
      }),

      defineTool({
        name: 'create_recipe',
        description:
          'Ein neues Rezept erfinden und in der Bibliothek des Haushalts speichern, z. B. aus vorhandenen Zutaten. Dauert etwa eine halbe Minute.',
        parameters: z.strictObject({
          wish: z.string().trim().min(1).max(1000).describe('Was es sein soll, samt Zutaten'),
          servings: servingsParam.nullable().describe('null = nicht angegeben (2)'),
        }),
        kind: 'write',
        affects: ['recipes'],
        execute: async (p, ctx) => {
          const content = await this.ai.recipe(ctx.householdId, ctx.userId, {
            prompt: p.wish,
            servings: p.servings ?? 2,
          });
          const recipe = await this.recipes.create(ctx.householdId, ctx.userId, content);
          return {
            data: { id: recipe.id, title: content.title, description: content.description },
            label: `Rezept „${content.title}“ gespeichert`,
            references: [
              { type: 'recipe', id: recipe.id, action: 'created', title: content.title },
            ],
          };
        },
      }),

      defineTool({
        name: 'create_meal_plan_draft',
        description:
          'Entwurf für einen Wochenplan erzeugen (Montag bis Sonntag, höchstens 14 Tage). Es wird nichts geplant: die Person prüft und übernimmt den Entwurf in der App. Dauert bis zu einer Minute, nur einmal aufrufen.',
        parameters: z.strictObject({
          from: dayParam.describe('erster Tag, bei einer Woche der Montag'),
          to: dayParam.describe('letzter Tag, bei einer Woche der Sonntag'),
          days: z
            .array(z.strictObject({ date: dayParam, servings: servingsParam }))
            .max(14)
            .nullable()
            .describe('Kochtage; null = übliche Tage und Portionen des Haushalts'),
          wishes: z.string().max(1000).nullable().describe('Wünsche für diese Woche'),
        }),
        kind: 'write',
        affects: [],
        execute: async (p, ctx) => {
          const { days: usual } = await this.settings.get(ctx.householdId);
          const days = p.days ?? [];
          if (!p.days) {
            for (let i = 0, date = p.from; date <= p.to && i < 14; i++, date = shiftDay(date, 1)) {
              const servings = usual[isoWeekday(date) - 1]?.servings;
              if (servings) days.push({ date, servings });
            }
          }
          const wishes = p.wishes ?? '';
          const plan = await this.ai.plan(ctx.householdId, ctx.userId, {
            from: p.from,
            to: p.to,
            days,
            wishes,
          });
          return {
            data: {
              status: 'Entwurf, noch nicht übernommen',
              meals: plan.days.map((d) => ({
                weekday: weekdayName(d.date),
                date: d.date,
                title: d.meal?.recipe.title ?? 'kein Gericht gelungen',
              })),
            },
            label: 'Wochenplanentwurf erstellt',
            mealDraft: { ...(await this.draft(ctx, wishes, plan.days)), from: p.from, to: p.to },
          };
        },
      }),

      defineTool({
        name: 'suggest_meal',
        description:
          'Vorschlag für einen einzelnen Tag, auch als Tausch für ein geplantes Gericht („Tausche Donnerstag gegen etwas Vegetarisches“). Die übrigen Tage bleiben unverändert. Die Person übernimmt den Vorschlag in der App.',
        parameters: z.strictObject({
          date: dayParam,
          recipe_id: idParam('eines gespeicherten Rezepts')
            .nullable()
            .describe('ein bestimmtes gespeichertes Rezept; null = neu erfinden'),
          wish: z.string().max(1000).nullable().describe('z. B. "vegetarisch"'),
          servings: servingsParam.nullable().describe('null = wie bisher bzw. üblich'),
        }),
        kind: 'write',
        affects: [],
        execute: async (p, ctx) => {
          const [week, { days: usual }] = await Promise.all([
            this.plans.list(ctx.householdId, shiftDay(p.date, -6), shiftDay(p.date, 6)),
            this.settings.get(ctx.householdId),
          ]);
          const current = week.find((e) => e.date === p.date);
          const servings =
            p.servings ?? current?.servings ?? usual[isoWeekday(p.date) - 1]?.servings ?? 2;
          const wishes = p.wish ?? '';
          let meal: DraftDay['meal'];
          if (p.recipe_id) {
            const recipe = await this.recipes.get(ctx.householdId, p.recipe_id);
            meal = { recipeId: recipe.id, imageId: recipe.imageId, recipe: recipe.content };
          } else {
            meal = await this.ai.replace(ctx.householdId, ctx.userId, {
              date: p.date,
              servings,
              mode: 'replace',
              instruction: wishes,
              current: current?.recipe ?? null,
              others: week.filter((e) => e !== current).map((e) => e.recipe.title),
            });
          }
          return {
            data: {
              status: 'Vorschlag, noch nicht übernommen',
              title: meal.recipe.title,
              description: meal.recipe.description,
              replaces: current?.recipe.title ?? null,
            },
            label: `Vorschlag für ${weekdayName(p.date)}: ${meal.recipe.title}`,
            mealDraft: await this.draft(ctx, wishes, [{ date: p.date, servings, meal }]),
          };
        },
      }),

      defineTool({
        name: 'add_recipe_to_shopping_list',
        description:
          'Alle Zutaten eines gespeicherten Rezepts für die Portionszahl auf eine Einkaufsliste setzen. Übliche Vorräte wie Salz bleiben weg.',
        parameters: z.strictObject({
          recipe_id: idParam('des Rezepts'),
          servings: servingsParam.nullable().describe('null = Portionen des Rezepts'),
          list_id: idParam('der Einkaufsliste')
            .nullable()
            .describe('null = Standardliste des Haushalts für Wochenpläne'),
        }),
        kind: 'write',
        affects: ['shopping'],
        execute: async (p, ctx) => {
          const [recipe, { shoppingListId }, lists] = await Promise.all([
            this.recipes.get(ctx.householdId, p.recipe_id),
            this.settings.get(ctx.householdId),
            this.lists.list(ctx.householdId),
          ]);
          const wanted = p.list_id ?? shoppingListId ?? (lists.length === 1 ? lists[0]!.id : null);
          const list = lists.find((l) => l.id === wanted);
          if (!list) {
            throw new ToolError(
              `Welche Einkaufsliste? Es gibt: ${lists.map((l) => `${l.name} (${l.id})`).join(', ')}.`,
            );
          }
          const { added } = await this.recipes.shop(ctx.householdId, ctx.userId, recipe.id, {
            listId: list.id,
            servings: p.servings ?? recipe.content.servings,
          });
          return {
            data: { list: list.name, added },
            label: `Zutaten für „${recipe.content.title}“ auf „${list.name}“`,
            references: [
              {
                type: 'shopping_list',
                id: list.id,
                action: 'updated',
                title: list.name,
                note: added.join(', '),
              },
            ],
          };
        },
      }),
    ];
  }
}
