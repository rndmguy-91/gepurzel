import { describe, expect, it } from 'vitest';
import { normalizeSteps, recipeContentSchema, stepText, type RecipeStep } from '@gepurzel/shared';
import { toStrictSchema } from '../ai/providers/strict-schema';
import { aiPlanSchema, aiRecipeSchema, toRecipeInput, type AiRecipe } from './recipe-ai.schema';

type Part = AiRecipe['steps'][number]['parts'][number];
const text = (value: string): Part => ({
  text: value,
  ingredient: null,
  amount: null,
  mention: false,
  label: null,
});
const use = (key: string, over: Partial<Part> = {}): Part => ({
  ...text(''),
  text: null,
  ingredient: key,
  ...over,
});
const recipe = (steps: Part[][]): AiRecipe => ({
  title: 'Reispfanne',
  description: 'Cremig.',
  total_minutes: 30,
  prep_minutes: null,
  cook_minutes: 0,
  kcal_per_serving: 600,
  diet: 'vegetarian',
  ingredients: [
    { key: 'reis', name: 'Reis', amount: 300, unit: 'g', note: null, scalable: true },
    { key: 'sahne', name: 'Kochsahne', amount: 200, unit: 'ml', note: '', scalable: true },
    { key: 'salz', name: 'Salz', amount: 0, unit: 'none', note: null, scalable: true },
  ],
  steps: steps.map((parts) => ({ title: 'Kochen', parts })),
});
const read = (steps: Part[][], factor = 1) => {
  const input = toRecipeInput(recipe(steps), 4);
  // wie RecipesService.prepare
  const content = recipeContentSchema.parse({
    ...input,
    steps: normalizeSteps(input.steps as RecipeStep[]),
  });
  return content.steps.map((s) => stepText(s, content.ingredients, factor));
};

describe('Rezept der KI', () => {
  it('macht aus Teilmengen Anteile, die mitrechnen', () => {
    const steps = [
      [text('Gib '), use('sahne', { amount: 150 }), text(' dazu.')],
      [
        text('Den '),
        use('reis', { mention: true, label: 'gekochten Reis' }),
        text(' mit '),
        use('sahne', { amount: 50 }),
        text(' verrühren.'),
      ],
    ];
    expect(read(steps)).toEqual([
      'Gib 150 ml Kochsahne dazu.',
      'Den gekochten Reis mit 50 ml Kochsahne verrühren.',
    ]);
    expect(read(steps, 0.5)[0]).toBe('Gib 75 ml Kochsahne dazu.');
  });

  it('ergänzt Leerzeichen und verbraucht nichts doppelt', () => {
    expect(
      read([
        [text('Koche'), use('reis'), text('mit'), use('salz'), text('.')],
        [use('reis'), text(' servieren.')],
      ]),
    ).toEqual(['Koche 300 g Reis mit Salz.', 'Reis servieren.']);
  });

  it('lehnt unbekannte Zutaten ab', () => {
    expect(() => read([[use('curry')]])).toThrow(/unbekannte Zutat/);
  });

  it('hat strict-taugliche Antwortformate', () => {
    for (const schema of [aiRecipeSchema, aiPlanSchema]) {
      expect(toStrictSchema(schema)).toMatchObject({ type: 'object', additionalProperties: false });
    }
  });
});
