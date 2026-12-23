import { z } from 'zod';
import { formatAmount, quantityUnits, unitIds, type QuantityUnit } from './shopping-quantities';

/**
 * Rezepte. Zutaten und Zubereitung sind strukturiert: Die Zubereitung enthält keine Mengen als
 * Text, sondern Verweise auf Zutaten. Zutatenliste und Zubereitung rechnen deshalb immer mit
 * denselben Daten und derselben Funktion (`ingredientAmount`).
 */

export const recipeDiets = {
  meat: 'Mit Fleisch',
  fish: 'Mit Fisch',
  vegetarian: 'Vegetarisch',
  vegan: 'Vegan',
} as const;
export type RecipeDiet = keyof typeof recipeDiets;
export const recipeDietIds = Object.keys(recipeDiets) as [RecipeDiet, ...RecipeDiet[]];

export const MAX_SERVINGS = 24;
export const servingsSchema = z
  .number()
  .int('Portionen bitte als ganze Zahl angeben')
  .min(1, 'Mindestens eine Portion')
  .max(MAX_SERVINGS, `Höchstens ${MAX_SERVINGS} Portionen`);

/** Kennung innerhalb eines Rezepts (Zutat, Schritt) */
const localId = z.string().regex(/^[\w-]{1,60}$/, 'Ungültige Kennung');

export const recipeIngredientSchema = z.object({
  id: localId,
  /** Artikel des Einkaufskatalogs; setzt der Server aus dem Namen */
  articleId: z.string().max(80).nullable().default(null),
  name: z.string().trim().min(1, 'Bitte die Zutat benennen').max(120),
  /** Menge für `servings` Portionen; null = ohne Mengenangabe („Salz nach Geschmack“) */
  amount: z.number().positive('Die Menge muss größer als 0 sein').max(100_000).nullable(),
  unit: z.enum(unitIds),
  /** Zusatz, z. B. „fein gehackt“ oder „nach Geschmack“ */
  note: z.string().trim().max(120).nullable().default(null),
  /** false = bleibt bei jeder Portionszahl gleich (z. B. 1 Lorbeerblatt) */
  scalable: z.boolean().default(true),
});
export type RecipeIngredient = z.infer<typeof recipeIngredientSchema>;

export const stepSegmentSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('text'), value: z.string().max(2000) }),
  z.object({
    type: z.literal('ingredient'),
    ingredientId: localId,
    /** Anteil der Gesamtmenge in diesem Schritt; fehlt = alles */
    share: z.number().positive().max(1).optional(),
    /** Nur der Name, ohne Menge: schon verarbeitete Zutat („den gekochten Reis“) */
    mention: z.boolean().optional(),
    /** Andere Wortform im Satz, z. B. „gekochten Reis“ */
    label: z.string().trim().min(1).max(120).optional(),
  }),
]);
export type StepSegment = z.infer<typeof stepSegmentSchema>;
export type IngredientSegment = Extract<StepSegment, { type: 'ingredient' }>;

export const recipeStepSchema = z.object({
  id: localId,
  /** Kurze Überschrift, z. B. „Reis kochen“ */
  title: z.string().trim().max(80).nullable().default(null),
  content: z.array(stepSegmentSchema).min(1).max(80),
});
export type RecipeStep = z.infer<typeof recipeStepSchema>;

const minutes = z.number().int().min(1).max(2880).nullable().default(null);

/** Alles, was ein Rezept ausmacht, ohne Kennung und Bild. So liegt es auch im Wochenplan. */
export const recipeContentSchema = z
  .object({
    title: z.string().trim().min(1, 'Bitte einen Namen für das Rezept angeben').max(160),
    description: z.string().trim().max(2000).nullable().default(null),
    /** Portionen, für die die Mengen gelten */
    servings: servingsSchema,
    /** Zubereitungszeit insgesamt */
    totalMinutes: minutes,
    prepMinutes: minutes,
    cookMinutes: minutes,
    kcalPerServing: z.number().int().min(1).max(5000).nullable().default(null),
    diet: z.enum(recipeDietIds).nullable().default(null),
    ingredients: z.array(recipeIngredientSchema).max(60),
    steps: z.array(recipeStepSchema).max(40),
  })
  .superRefine((recipe, ctx) => {
    const issue = (message: string, path: (string | number)[]) =>
      ctx.addIssue({ code: 'custom', message, path });
    const byId = new Map(recipe.ingredients.map((i) => [i.id, i]));
    if (byId.size !== recipe.ingredients.length) {
      issue('Zutaten müssen eindeutig sein', ['ingredients']);
    }
    if (new Set(recipe.steps.map((s) => s.id)).size !== recipe.steps.length) {
      issue('Schritte müssen eindeutig sein', ['steps']);
    }
    const used = new Map<string, number>();
    recipe.steps.forEach((step, index) => {
      for (const segment of step.content) {
        if (segment.type !== 'ingredient') continue;
        const ingredient = byId.get(segment.ingredientId);
        if (!ingredient) {
          issue(`Schritt ${index + 1} nennt eine Zutat, die es im Rezept nicht gibt`, [
            'steps',
            index,
          ]);
          continue;
        }
        if (segment.mention || ingredient.amount === null) continue;
        const sum = (used.get(ingredient.id) ?? 0) + (segment.share ?? 1);
        used.set(ingredient.id, sum);
        if (sum > 1 + SHARE_TOLERANCE) {
          issue(
            `Die Schritte verwenden zusammen mehr „${ingredient.name}“, als in der Zutatenliste steht`,
            ['steps', index],
          );
        }
      }
    });
  });
export type RecipeContent = z.infer<typeof recipeContentSchema>;
export type RecipeContentInput = z.input<typeof recipeContentSchema>;

/** Rundungsspielraum bei Anteilen (⅓ + ⅔) */
const SHARE_TOLERANCE = 0.005;

/**
 * Sorgt dafür, dass keine Zutat mehrfach ganz verbraucht wird: Die erste Nennung ohne Anteil
 * bekommt, was noch übrig ist, jede weitere ist eine reine Erwähnung. Leerer Text fällt weg.
 */
export function normalizeSteps(steps: readonly RecipeStep[]): RecipeStep[] {
  const used = new Map<string, number>();
  return steps
    .map((step) => ({
      ...step,
      content: step.content
        .filter((segment) => segment.type !== 'text' || segment.value !== '')
        .map((segment): StepSegment => {
          if (segment.type === 'text' || segment.mention) return segment;
          const before = used.get(segment.ingredientId) ?? 0;
          if (segment.share !== undefined) {
            used.set(segment.ingredientId, before + segment.share);
            return segment;
          }
          const rest = 1 - before;
          if (rest <= SHARE_TOLERANCE) return { ...segment, mention: true };
          used.set(segment.ingredientId, 1);
          return before > 0 ? { ...segment, share: rest } : segment;
        }),
    }))
    .filter((step) => step.content.length > 0);
}

/* ---------- Mengen berechnen und schreiben ---------- */

const EXACT_UNITS = new Set<QuantityUnit>(['g', 'ml', 'kg', 'l']);
const FRACTIONS: [number, string][] = [
  [0, ''],
  [1 / 4, '¼'],
  [1 / 3, '⅓'],
  [1 / 2, '½'],
  [2 / 3, '⅔'],
  [3 / 4, '¾'],
  [1, ''],
];

/** Gewichte und Volumen auf eine sinnvolle Genauigkeit; ganze Zahlen bleiben, wie sie sind */
function roundMeasure(amount: number): number {
  if (Math.abs(amount - Math.round(amount)) < 0.001) return Math.round(amount);
  if (amount >= 100) return Math.round(amount / 5) * 5;
  if (amount >= 10) return Math.round(amount);
  return Math.max(Math.round(amount * 2) / 2, 0.5);
}

/** Zählbares und Löffel: 1.5 → „1½“ */
function formatFraction(amount: number): string {
  if (amount >= 10) return formatAmount(Math.round(amount));
  const whole = Math.floor(amount);
  let best = FRACTIONS[0]!;
  for (const fraction of FRACTIONS) {
    if (Math.abs(fraction[0] - (amount - whole)) < Math.abs(best[0] - (amount - whole))) {
      best = fraction;
    }
  }
  if (best[0] === 1) return String(whole + 1);
  if (!best[1]) return whole === 0 ? '¼' : String(whole);
  return `${whole || ''}${best[1]}`;
}

/** Menge in Rezepten: 1500 g → „1,5 kg“, 0,5 EL → „½ EL“, 2 Stück → „2“ */
export function formatRecipeAmount(amount: number, unit: QuantityUnit): string {
  if (EXACT_UNITS.has(unit)) {
    let value = unit === 'kg' || unit === 'l' ? amount * 1000 : amount;
    const small = unit === 'kg' || unit === 'g' ? 'g' : 'ml';
    value = roundMeasure(value);
    if (value < 1000) return `${formatAmount(value)} ${small}`;
    return `${formatAmount(Math.round(value / 10) / 100)} ${small === 'g' ? 'kg' : 'l'}`;
  }
  const text = formatFraction(amount);
  if (unit === 'none' || unit === 'piece') return text;
  const { one, many } = quantityUnits[unit];
  return `${text} ${amount > 1 && text !== '1' ? many : one}`;
}

export const portionFactor = (wanted: number, base: number): number => wanted / base;

/** Menge einer Zutat für den Portionsfaktor, optional nur ein Anteil davon; null = ohne Menge */
export function ingredientAmount(
  ingredient: Pick<RecipeIngredient, 'amount' | 'scalable'>,
  factor: number,
  share = 1,
): number | null {
  if (ingredient.amount === null) return null;
  return ingredient.amount * (ingredient.scalable ? factor : 1) * share;
}

/** „300 g“, „½ EL“; null = ohne Menge */
export function ingredientQuantity(
  ingredient: RecipeIngredient,
  factor: number,
  share = 1,
): string | null {
  const amount = ingredientAmount(ingredient, factor, share);
  return amount === null ? null : formatRecipeAmount(amount, ingredient.unit);
}

/** Text eines Verweises in der Zubereitung: „300 g Reis“, bei reiner Erwähnung „Reis“ */
export function segmentText(
  segment: IngredientSegment,
  ingredient: RecipeIngredient,
  factor: number,
): string {
  const name = segment.label ?? ingredient.name;
  if (segment.mention) return name;
  const quantity = ingredientQuantity(ingredient, factor, segment.share);
  return quantity ? `${quantity} ${name}` : name;
}

/** Ein Schritt als reiner Text, z. B. für die KI */
export function stepText(
  step: RecipeStep,
  ingredients: readonly RecipeIngredient[],
  factor = 1,
): string {
  return step.content
    .map((segment) => {
      if (segment.type === 'text') return segment.value;
      const ingredient = ingredients.find((i) => i.id === segment.ingredientId);
      return ingredient ? segmentText(segment, ingredient, factor) : '';
    })
    .join('');
}

/** Gesamtzeit; ohne eigene Angabe aus Vorbereitung und Garzeit */
export function recipeMinutes(
  recipe: Pick<RecipeContent, 'totalMinutes' | 'prepMinutes' | 'cookMinutes'>,
): number | null {
  return recipe.totalMinutes ?? ((recipe.prepMinutes ?? 0) + (recipe.cookMinutes ?? 0) || null);
}

export function formatMinutes(total: number): string {
  if (total < 60) return `${total} Min.`;
  const rest = total % 60;
  return `${Math.floor(total / 60)} Std.${rest ? ` ${rest} Min.` : ''}`;
}

/* ---------- API ---------- */

export type RecipeSummaryDto = {
  id: string;
  title: string;
  description: string | null;
  servings: number;
  minutes: number | null;
  kcalPerServing: number | null;
  diet: RecipeDiet | null;
  /** Bildkennung für /api/recipe-images/:id */
  imageId: string | null;
  /** Durchschnitt der Bewertungen, 1 bis 5; null = noch keine */
  rating: number | null;
  /** für die Suche in der Bibliothek */
  ingredientNames: string[];
};

/** Sterne einer Person für ein gespeichertes Rezept; null nimmt die Bewertung zurück */
export const MAX_STARS = 5;
export const recipeRatingSchema = z.object({
  stars: z.number().int().min(1).max(MAX_STARS).nullable(),
});
export type RecipeRatingInput = z.infer<typeof recipeRatingSchema>;
export type RecipeRating = { userId: string; stars: number };

export const averageStars = (ratings: readonly { stars: number }[]): number | null =>
  ratings.length === 0 ? null : ratings.reduce((sum, r) => sum + r.stars, 0) / ratings.length;

/** „4,5“, bei ganzen Zahlen „4“ */
export const formatStars = (stars: number): string =>
  stars.toLocaleString('de-DE', { maximumFractionDigits: 1 });

export type RecipeImageJob = { status: 'pending' } | { status: 'error'; message: string };

export type RecipeDto = {
  id: string;
  content: RecipeContent;
  imageId: string | null;
  /** Bild wird gerade erzeugt bzw. konnte nicht erzeugt werden */
  imageJob: RecipeImageJob | null;
  ratings: RecipeRating[];
  /** zählt bei jeder inhaltlichen Änderung hoch */
  revision: number;
  updatedAt: string;
};

export const recipeGenerateSchema = z.object({
  /** Was gekocht werden soll; bei `base` die gewünschte Änderung */
  prompt: z.string().trim().min(1, 'Bitte kurz beschreiben, was es sein soll').max(1000),
  servings: servingsSchema.default(2),
  /** Vorhandenes Rezept als Grundlage; das Original bleibt unverändert */
  base: recipeContentSchema.nullable().default(null),
});
export type RecipeGenerateInput = z.input<typeof recipeGenerateSchema>;

/** Höchstgröße eines hochgeladenen Fotos (die App verkleinert es vorher) */
export const RECIPE_IMAGE_MAX_BYTES = 2_000_000;
export const recipeImageSchema = z.object({
  /** Bild als Base64, ohne Data-URL-Vorspann */
  data: z
    .string()
    .min(1)
    .max(Math.ceil((RECIPE_IMAGE_MAX_BYTES * 4) / 3) + 4, 'Das Bild ist zu groß'),
});
export type RecipeImageInput = z.infer<typeof recipeImageSchema>;

/** Zutaten eines Rezepts ohne Wochenplan auf eine Einkaufsliste setzen */
export const recipeShoppingSchema = z.object({
  listId: z.uuid('Bitte eine Einkaufsliste wählen'),
  servings: servingsSchema,
});
export type RecipeShoppingInput = z.infer<typeof recipeShoppingSchema>;
export type ShoppingAddResult = { listId: string; added: string[] };
