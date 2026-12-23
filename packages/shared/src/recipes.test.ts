import { describe, expect, it } from 'vitest';
import {
  formatRecipeAmount,
  ingredientQuantity,
  normalizeSteps,
  portionFactor,
  recipeContentSchema,
  stepText,
  type RecipeContentInput,
} from './recipes';

const recipe = (over: Partial<RecipeContentInput> = {}) =>
  recipeContentSchema.parse({
    title: 'Reis mit Hähnchen',
    servings: 4,
    ingredients: [
      { id: 'rice', name: 'Reis', amount: 300, unit: 'g' },
      { id: 'water', name: 'Wasser', amount: 600, unit: 'ml' },
      { id: 'cream', name: 'Kochsahne', amount: 200, unit: 'ml' },
      { id: 'pepper', name: 'Paprika', amount: 2, unit: 'piece' },
      { id: 'salt', name: 'Salz', amount: null, unit: 'none', note: 'nach Geschmack' },
      { id: 'bay', name: 'Lorbeerblatt', amount: 1, unit: 'piece', scalable: false },
    ],
    steps: [
      {
        id: 's1',
        content: [
          { type: 'text', value: 'Gib ' },
          { type: 'ingredient', ingredientId: 'rice' },
          { type: 'text', value: ' zusammen mit ' },
          { type: 'ingredient', ingredientId: 'water' },
          { type: 'text', value: ' in einen Kochtopf und koche es 15 Minuten bei 180 °C.' },
        ],
      },
    ],
    ...over,
  });

describe('Portionen', () => {
  it('rechnet die Zutatenliste um, ohne die Basis zu verändern', () => {
    const r = recipe();
    const factor = portionFactor(2, r.servings);
    expect(r.ingredients.map((i) => ingredientQuantity(i, factor))).toEqual([
      '150 g',
      '300 ml',
      '100 ml',
      '1',
      null,
      '1',
    ]);
    expect(r.ingredients[0]!.amount).toBe(300);
  });

  it('rechnet Mengen im Fließtext mit, Zeiten und Temperaturen nicht', () => {
    const r = recipe();
    expect(stepText(r.steps[0]!, r.ingredients)).toBe(
      'Gib 300 g Reis zusammen mit 600 ml Wasser in einen Kochtopf und koche es 15 Minuten bei 180 °C.',
    );
    expect(stepText(r.steps[0]!, r.ingredients, 0.5)).toBe(
      'Gib 150 g Reis zusammen mit 300 ml Wasser in einen Kochtopf und koche es 15 Minuten bei 180 °C.',
    );
  });

  it('teilt eine Zutat auf mehrere Schritte auf', () => {
    const r = recipe({
      steps: [
        { id: 'a', content: [{ type: 'ingredient', ingredientId: 'cream', share: 0.75 }] },
        { id: 'b', content: [{ type: 'ingredient', ingredientId: 'cream', share: 0.25 }] },
        {
          id: 'c',
          content: [
            { type: 'text', value: 'Den ' },
            { type: 'ingredient', ingredientId: 'rice', mention: true, label: 'gekochten Reis' },
            { type: 'text', value: ' unterheben.' },
          ],
        },
      ],
    });
    const texts = (f: number) => r.steps.map((s) => stepText(s, r.ingredients, f));
    expect(texts(1)).toEqual([
      '150 ml Kochsahne',
      '50 ml Kochsahne',
      'Den gekochten Reis unterheben.',
    ]);
    expect(texts(0.5).slice(0, 2)).toEqual(['75 ml Kochsahne', '25 ml Kochsahne']);
  });

  it('schreibt Mengen lesbar', () => {
    expect(formatRecipeAmount(1500, 'g')).toBe('1,5 kg');
    expect(formatRecipeAmount(0.5, 'tbsp')).toBe('½ EL');
    expect(formatRecipeAmount(1.5, 'piece')).toBe('1½');
    expect(formatRecipeAmount(1 / 3, 'tsp')).toBe('⅓ TL');
    expect(formatRecipeAmount(166.6667, 'g')).toBe('165 g');
    expect(formatRecipeAmount(2, 'clove')).toBe('2 Zehen');
    expect(formatRecipeAmount(1, 'pinch')).toBe('1 Prise');
    expect(formatRecipeAmount(0.25, 'l')).toBe('250 ml');
  });
});

describe('Zutatenverweise', () => {
  it('lehnt Verweise auf unbekannte Zutaten ab', () => {
    expect(() =>
      recipe({ steps: [{ id: 'a', content: [{ type: 'ingredient', ingredientId: 'nix' }] }] }),
    ).toThrow(/gibt/);
  });

  it('lehnt mehr als die ganze Menge ab', () => {
    const steps = [0.75, 0.5].map((share, i) => ({
      id: `s${i}`,
      content: [{ type: 'ingredient' as const, ingredientId: 'cream', share }],
    }));
    expect(() => recipe({ steps })).toThrow(/mehr/);
  });

  it('macht aus mehrfacher Nennung Rest und Erwähnung', () => {
    const steps = normalizeSteps([
      {
        id: 'a',
        title: null,
        content: [{ type: 'ingredient', ingredientId: 'cream', share: 0.75 }],
      },
      { id: 'b', title: null, content: [{ type: 'ingredient', ingredientId: 'cream' }] },
      { id: 'c', title: null, content: [{ type: 'ingredient', ingredientId: 'cream' }] },
      { id: 'd', title: null, content: [{ type: 'text', value: '' }] },
    ]);
    expect(steps).toHaveLength(3);
    expect(steps[1]!.content[0]).toMatchObject({ share: 0.25 });
    expect(steps[2]!.content[0]).toMatchObject({ mention: true });
    expect(() => recipe({ steps })).not.toThrow();
  });
});
