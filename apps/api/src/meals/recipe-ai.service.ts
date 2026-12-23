import {
  HttpException,
  Injectable,
  Logger,
  ServiceUnavailableException,
  BadGatewayException,
} from '@nestjs/common';
import {
  formatStars,
  isoWeekday,
  mealPlanGenerateSchema,
  mealReplaceSchema,
  recipeDiets,
  recipeGenerateSchema,
  shiftDay,
  violatedRestriction,
  type DraftMeal,
  type MealPlanGenerateInput,
  type MealPlanGenerateResult,
  type MealReplaceInput,
  type MealSettings,
  type RecipeContent,
  type RecipeGenerateInput,
} from '@gepurzel/shared';
import { z } from 'zod';
import { AI_TOO_MANY, AiOutputError, describeAiError } from '../ai/providers/ai.errors';
import { AiUsage } from '../ai/providers/ai.usage';
import { OpenAiProvider } from '../ai/providers/openai.provider';
import { MealPlansService } from './meal-plans.service';
import { MealSettingsService } from './meal-settings.service';
import {
  dayLine,
  describeRecipe,
  describeSettings,
  PLAN_RULES,
  RECIPE_RULES,
} from './recipe-ai.instructions';
import { aiPlanSchema, aiRecipeSchema, toRecipeInput } from './recipe-ai.schema';
import { RecipesService } from './recipes.service';

/** Knapp unter dem Zeitlimit von nginx (120 s) */
const TOTAL_MS = 105_000;
const PLAN_TIMEOUT_MS = 35_000;
const RECIPE_TIMEOUT_MS = 60_000;
/** Gerichte der letzten Wochen, die nicht gleich wiederkommen sollen */
const HISTORY_DAYS = 21;
const KNOWN_RECIPES = 80;

type RecipeRequest = {
  task: string;
  servings: number;
  settings: MealSettings;
};

/**
 * Rezepte und Wochenpläne von der KI. Zwei Stufen: erst die Gerichte der Woche festlegen, dann
 * alle neuen Rezepte gleichzeitig schreiben. Gespeichert wird hier nichts. Mengen für andere
 * Portionen und den Einkauf rechnet immer die App, nie das Modell.
 */
@Injectable()
export class RecipeAiService {
  private readonly logger = new Logger(RecipeAiService.name);

  constructor(
    private readonly provider: OpenAiProvider,
    private readonly usage: AiUsage,
    private readonly settings: MealSettingsService,
    private readonly recipes: RecipesService,
    private readonly plans: MealPlansService,
  ) {}

  /** Prüft Zugang und Limit und übersetzt technische Fehler */
  private async guarded<T>(userId: string, run: (signal: AbortSignal) => Promise<T>): Promise<T> {
    if (!this.provider.available) {
      throw new ServiceUnavailableException('Die KI ist noch nicht eingerichtet');
    }
    if (!this.usage.allow(userId)) throw new HttpException(AI_TOO_MANY, 429);
    try {
      return await run(AbortSignal.timeout(TOTAL_MS));
    } catch (error) {
      if (error instanceof HttpException) throw error;
      throw new BadGatewayException(describeAiError(error, this.logger));
    }
  }

  /** Neues Rezept oder Variante eines vorhandenen */
  recipe(householdId: string, userId: string, raw: RecipeGenerateInput): Promise<RecipeContent> {
    const input = recipeGenerateSchema.parse(raw);
    return this.guarded(userId, async (signal) =>
      this.write(
        {
          task: input.base ? adaptTask(input.base, input.prompt) : `Gewünscht: ${input.prompt}`,
          servings: input.servings,
          settings: await this.settings.get(householdId),
        },
        signal,
      ),
    );
  }

  /** Entwurf für den Zeitraum. Tage, deren Rezept nicht gelingt, kommen ohne Gericht zurück. */
  plan(
    householdId: string,
    userId: string,
    raw: MealPlanGenerateInput,
  ): Promise<MealPlanGenerateResult> {
    const input = mealPlanGenerateSchema.parse(raw);
    return this.guarded(userId, async (signal) => {
      const [settings, library, recent] = await Promise.all([
        this.settings.get(householdId),
        this.recipes.list(householdId),
        this.plans.list(householdId, shiftDay(input.from, -HISTORY_DAYS), shiftDay(input.from, -1)),
      ]);
      // Rezepte mit verbotenen Zutaten gar nicht erst anbieten
      const known = library
        .filter(
          (r) =>
            !violatedRestriction(
              { ingredients: r.ingredientNames.map((name) => ({ name })) as never },
              settings.restrictions,
            ),
        )
        .slice(0, KNOWN_RECIPES);
      const instructions = `${PLAN_RULES}\n\n${describeSettings(settings)}`;
      const request = `Zeitraum: ${input.from} bis ${input.to}
Tage:
${input.days.map((d) => dayLine(d.date, d.servings, settings.days[isoWeekday(d.date) - 1]?.note ?? '')).join('\n')}

Wünsche für diese Woche: ${input.wishes || 'keine'}

Steht für diese Woche schon fest (nicht wiederholen, für Abwechslung sorgen): ${input.others.map((o) => o.title).join('; ') || 'nichts'}

Gab es in den letzten Wochen: ${recent.map((e) => e.recipe.title).join('; ') || 'nichts bekannt'}

Vorhandene Rezepte:
${known.map((r, i) => `r${i + 1}: ${r.title} (${[r.diet && recipeDiets[r.diet], r.minutes && `${r.minutes} Min.`, r.rating && `${formatStars(r.rating)} von 5 Sternen`].filter(Boolean).join(', ')})`).join('\n') || '- noch keine'}`;

      const meals = await this.outline(
        { instructions, request, from: input.from, to: input.to, known: known.length },
        // Ohne besondere Wünsche gilt die Obergrenze für Fleisch genau
        input.wishes || settings.maxMeatDishes === null
          ? null
          : Math.max(
              settings.maxMeatDishes - input.others.filter((o) => o.diet === 'meat').length,
              0,
            ),
        signal,
      );

      let failure: unknown;
      const days = await Promise.all(
        meals.map(async (meal) => {
          const servings = Math.min(Math.max(meal.servings, 1), 24);
          const existing = meal.existing ? known[Number(meal.existing.slice(1)) - 1] : undefined;
          try {
            return {
              date: meal.date,
              servings,
              meal: existing
                ? await this.fromLibrary(householdId, existing.id)
                : asDraft(
                    await this.write(
                      {
                        task: `Gericht: ${meal.title}
Idee: ${meal.idea}
Zubereitungszeit: höchstens etwa ${meal.minutes} Minuten
Wünsche für die ganze Woche (nur beachten, was dieses Gericht betrifft): ${input.wishes || 'keine'}
Andere Gerichte der Woche: ${meals
                          .filter((m) => m !== meal)
                          .map((m) => m.title)
                          .concat(input.others.map((o) => o.title))
                          .join('; ')}`,
                        servings,
                        settings,
                      },
                      signal,
                    ),
                  ),
            };
          } catch (error) {
            failure = error;
            return { date: meal.date, servings, meal: null };
          }
        }),
      );
      // Teilergebnisse sind brauchbar, gar keins ist ein Fehler
      if (days.every((d) => d.meal === null)) throw failure;
      return { days };
    });
  }

  /** Nur dieses eine Gericht; der Rest des Plans ist Kontext und kommt nicht zurück */
  replace(householdId: string, userId: string, raw: MealReplaceInput): Promise<DraftMeal> {
    const input = mealReplaceSchema.parse(raw);
    return this.guarded(userId, async (signal) => {
      const settings = await this.settings.get(householdId);
      const context = `${dayLine(input.date, input.servings, settings.days[isoWeekday(input.date) - 1]?.note ?? '')}
Andere Gerichte der Woche (nicht wiederholen, für Abwechslung sorgen): ${input.others.join('; ') || 'keine'}
Wünsche für die Woche: ${input.wishes || 'keine'}`;
      const task =
        input.mode === 'adapt' && input.current
          ? adaptTask(input.current, input.instruction || 'eine gelungene Variante')
          : `Ein anderes Gericht${input.current ? ` anstelle von „${input.current.title}“` : ''}.
Wunsch für dieses Gericht (hat Vorrang): ${input.instruction || 'keiner'}`;
      return asDraft(
        await this.write(
          { task: `${task}\n\nEinplanung:\n${context}`, servings: input.servings, settings },
          signal,
        ),
      );
    });
  }

  private async fromLibrary(householdId: string, id: string): Promise<DraftMeal> {
    const recipe = await this.recipes.get(householdId, id);
    return { recipeId: recipe.id, imageId: recipe.imageId, recipe: recipe.content };
  }

  /** Erste Stufe: welches Gericht an welchem Tag */
  private outline(
    ctx: { instructions: string; request: string; from: string; to: string; known: number },
    maxMeat: number | null,
    signal: AbortSignal,
  ) {
    return this.retrying(async (feedback) => {
      const { meals } = await this.provider.createJson(
        {
          name: 'wochenplan',
          schema: aiPlanSchema,
          instructions: ctx.instructions,
          input: ctx.request + feedback,
          maxTokens: 6000,
        },
        signal,
        PLAN_TIMEOUT_MS,
      );
      const dates = new Set(meals.map((m) => m.date));
      if (meals.length === 0) throw new AiOutputError('Es fehlt mindestens ein Gericht.');
      if (dates.size !== meals.length) throw new AiOutputError('Ein Tag kommt doppelt vor.');
      for (const { date, existing } of meals) {
        if (!z.iso.date().safeParse(date).success || date < ctx.from || date > ctx.to) {
          throw new AiOutputError(`${date} liegt nicht im Zeitraum.`);
        }
        const number = existing === null ? 1 : Number(/^r(\d+)$/.exec(existing)?.[1]);
        if (existing !== null && !(number >= 1 && number <= ctx.known)) {
          throw new AiOutputError(`Das Rezept ${existing} gibt es nicht.`);
        }
      }
      if (maxMeat !== null && meals.filter((m) => m.diet === 'meat').length > maxMeat) {
        throw new AiOutputError(`Es dürfen höchstens ${maxMeat} Gerichte mit Fleisch sein.`);
      }
      return meals.sort((a, b) => a.date.localeCompare(b.date));
    }, signal);
  }

  /** Zweite Stufe: ein vollständiges Rezept, geprüft gegen Format und verbindliche Vorgaben */
  private write(request: RecipeRequest, signal: AbortSignal): Promise<RecipeContent> {
    return this.retrying(async (feedback) => {
      const answer = await this.provider.createJson(
        {
          name: 'rezept',
          schema: aiRecipeSchema,
          instructions: `${RECIPE_RULES}\n\n${describeSettings(request.settings)}`,
          input: `${request.task}\n\nPortionen: ${request.servings}${feedback}`,
          maxTokens: 8000,
        },
        signal,
        RECIPE_TIMEOUT_MS,
      );
      if (answer.ingredients.length === 0 || answer.steps.length === 0) {
        throw new AiOutputError('Zutaten oder Zubereitung fehlen.');
      }
      let recipe: RecipeContent;
      try {
        recipe = this.recipes.prepare(toRecipeInput(answer, request.servings));
      } catch (error) {
        if (!(error instanceof z.ZodError)) throw error;
        throw new AiOutputError(error.issues.map((i) => i.message).join('; '));
      }
      const violation = violatedRestriction(recipe, request.settings.restrictions);
      if (violation) {
        throw new AiOutputError(
          `„${violation.ingredient}“ verstößt gegen die verbindliche Vorgabe „${violation.restriction}“.`,
        );
      }
      return recipe;
    }, signal);
  }

  /** Unbrauchbare Antwort einmal mit Begründung wiederholen */
  private async retrying<T>(
    run: (feedback: string) => Promise<T>,
    signal: AbortSignal,
  ): Promise<T> {
    try {
      return await run('');
    } catch (error) {
      if (!(error instanceof AiOutputError) || signal.aborted) throw error;
      return run(
        `\n\nDein letzter Versuch wurde abgelehnt: ${error.message} Bitte vollständig neu und korrekt.`,
      );
    }
  }
}

const asDraft = (recipe: RecipeContent): DraftMeal => ({ recipeId: null, imageId: null, recipe });

const adaptTask = (base: RecipeContent, wish: string) =>
  `Passe dieses Rezept an. Behalte die Grundidee und alles, was der Wunsch nicht betrifft. Passe auch den Namen an, wenn er nicht mehr stimmt.
Wunsch: ${wish}

Rezept:
${describeRecipe(base)}`;
