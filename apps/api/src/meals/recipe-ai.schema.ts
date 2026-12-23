import { z } from 'zod';
import {
  recipeDietIds,
  unitIds,
  type IngredientSegment,
  type RecipeContentInput,
  type StepSegment,
} from '@gepurzel/shared';
import { AiOutputError } from '../ai/providers/ai.errors';

/**
 * Antwortformate für das Modell. Bewusst einfacher als unser Rezeptformat: Teilmengen gibt das
 * Modell als Menge an („150“ von 200 ml), den Anteil daraus rechnen wir aus.
 */
export const aiRecipeSchema = z.object({
  title: z.string(),
  description: z.string().describe('Ein Satz, der Lust auf das Gericht macht'),
  total_minutes: z.int().describe('Zubereitungszeit insgesamt in Minuten'),
  prep_minutes: z.int().nullable().describe('davon Vorbereitung'),
  cook_minutes: z.int().nullable().describe('davon Kochen oder Backen'),
  kcal_per_serving: z.int().nullable(),
  diet: z.enum(recipeDietIds),
  ingredients: z.array(
    z.object({
      key: z.string().describe('kurze eindeutige Kennung, z. B. "reis"'),
      name: z.string().describe('Name wie auf dem Einkaufszettel, ohne Menge, z. B. "Reis"'),
      amount: z.number().nullable().describe('Menge für alle Portionen; null = nach Geschmack'),
      unit: z.enum(unitIds).describe('piece = Stück, tbsp = EL, tsp = TL; none ohne Menge'),
      note: z.string().nullable().describe('z. B. "fein gehackt"; null = keine'),
      scalable: z.boolean().describe('false nur, wenn die Menge nie von den Portionen abhängt'),
    }),
  ),
  steps: z.array(
    z.object({
      title: z.string().describe('kurze Überschrift, zwei bis drei Wörter, z. B. "Reis kochen"'),
      parts: z.array(
        z.object({
          text: z.string().nullable().describe('Fließtext; null, wenn dieser Teil eine Zutat ist'),
          ingredient: z.string().nullable().describe('key einer Zutat; null bei Fließtext'),
          amount: z
            .number()
            .nullable()
            .describe(
              'nur wenn hier ein Teil der Menge verwendet wird: Teilmenge in ihrer Einheit',
            ),
          mention: z
            .boolean()
            .describe('true, wenn die Zutat schon verarbeitet ist und keine Menge stehen soll'),
          label: z
            .string()
            .nullable()
            .describe('andere Wortform im Satz, z. B. "gekochten Reis"; sonst null'),
        }),
      ),
    }),
  ),
});
export type AiRecipe = z.infer<typeof aiRecipeSchema>;

export const aiPlanSchema = z.object({
  meals: z.array(
    z.object({
      date: z.string().describe('YYYY-MM-DD'),
      servings: z.int(),
      existing: z.string().nullable().describe('Nummer eines vorhandenen Rezepts, z. B. "r3"'),
      title: z.string().describe('Name des Gerichts'),
      idea: z.string().describe('Bei neuen Gerichten: ein bis zwei Sätze, was es ausmacht'),
      diet: z.enum(recipeDietIds),
      minutes: z.int(),
    }),
  ),
});

const positive = (value: number | null) => (value !== null && value > 0 ? value : null);
const clip = (text: string | null, max: number) => text?.trim().slice(0, max) || null;

/** Antwort des Modells → unser Rezeptformat. Unbekannte Zutaten in Schritten sind ein Fehler. */
export function toRecipeInput(ai: AiRecipe, servings: number): RecipeContentInput {
  const ids = new Map<string, string>();
  const ingredients = ai.ingredients.map((i, index) => {
    const id = `z${index + 1}`;
    ids.set(i.key, id);
    const amount = positive(i.amount);
    return {
      id,
      name: i.name,
      amount,
      unit: i.unit,
      note: clip(i.note, 120),
      scalable: i.scalable,
    };
  });

  const used = new Map<string, number>();
  const steps = ai.steps.map((step, index) => {
    const content: StepSegment[] = [];
    for (const part of step.parts) {
      const last = content.at(-1);
      if (!part.ingredient) {
        let value = part.text ?? '';
        if (!value) continue;
        // Fehlende Leerzeichen neben einer Zutat ergänzen
        if (last?.type === 'ingredient' && /^[\p{L}\d(]/u.test(value)) value = ` ${value}`;
        content.push({ type: 'text', value });
        continue;
      }
      const id = ids.get(part.ingredient);
      if (!id) {
        throw new AiOutputError(
          `Schritt ${index + 1} nennt die unbekannte Zutat ${part.ingredient}`,
        );
      }
      if (last?.type === 'ingredient') content.push({ type: 'text', value: ' ' });
      else if (last?.type === 'text' && /[\p{L}\d,;.]$/u.test(last.value)) last.value += ' ';

      const total = ingredients.find((i) => i.id === id)!.amount;
      const segment: IngredientSegment = { type: 'ingredient', ingredientId: id };
      const label = clip(part.label, 120);
      if (label) segment.label = label;
      const wanted = positive(part.amount);
      if (part.mention) segment.mention = true;
      else if (total !== null && wanted !== null) {
        const before = used.get(id) ?? 0;
        const share = Math.min(wanted / total, 1 - before);
        if (share <= 0.005) segment.mention = true;
        else {
          used.set(id, before + share);
          if (share < 1) segment.share = share;
        }
      } else if (total !== null) {
        used.set(id, 1);
      }
      content.push(segment);
    }
    return { id: `s${index + 1}`, title: clip(step.title, 80), content };
  });

  return {
    title: ai.title.trim().slice(0, 160),
    description: clip(ai.description, 2000),
    servings,
    totalMinutes: positive(ai.total_minutes),
    prepMinutes: positive(ai.prep_minutes),
    cookMinutes: positive(ai.cook_minutes),
    kcalPerServing: positive(ai.kcal_per_serving),
    diet: ai.diet,
    ingredients,
    steps: steps.filter((s) => s.content.length > 0),
  };
}
