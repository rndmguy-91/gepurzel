import { describe, expect, it } from 'vitest';
import { catalogSeed } from './catalog';
import { createCatalogIndex } from './shopping-catalog';
import { collectNeeds, combineQuantity, formatNeed, needsToBuy } from './shopping-needs';
import type { QuantityUnit } from './shopping-quantities';

const catalog = createCatalogIndex(catalogSeed);
type Line = [name: string, amount: number | null, unit: QuantityUnit];
const meal = (servings: number, base: number, lines: Line[]) => ({
  servings,
  recipe: {
    servings: base,
    ingredients: lines.map(([name, amount, unit], i) => ({
      id: `z${i}`,
      articleId: null,
      name,
      amount,
      unit,
      note: null,
      scalable: true,
    })),
  },
});
const buy = (lines: Line[], pantry: string[] = []) =>
  collectNeeds([meal(1, 1, lines)], catalog, pantry).map((n) =>
    n.amount === null ? n.name : `${formatNeed(n.amount, n.unit!)} ${n.name}`,
  );

describe('Zutaten zusammenfassen', () => {
  it('zählt gleiche Zutaten in passenden Einheiten zusammen', () => {
    expect(
      buy([
        ['Reis', 300, 'g'],
        ['Reis', 200, 'g'],
      ]),
    ).toEqual(['500 g Reis']);
    expect(
      buy([
        ['Kartoffeln', 500, 'g'],
        ['Kartoffel', 1, 'kg'],
      ]),
    ).toEqual(['1,5 kg Kartoffeln']);
    expect(
      buy([
        ['Kochsahne', 200, 'ml'],
        ['Kochsahne', 250, 'ml'],
      ]),
    ).toEqual(['450 ml Kochsahne']);
    expect(
      buy([
        ['Zwiebel', 2, 'piece'],
        ['Zwiebeln', 3, 'none'],
      ]),
    ).toHaveLength(1);
    expect(
      buy([
        ['Karotten', 2, 'piece'],
        ['Möhren', 1, 'piece'],
      ]),
    ).toHaveLength(1);
  });

  it('hält verschiedene Produkte auseinander', () => {
    const pairs: [string, string][] = [
      ['Milch', 'laktosefreie Milch'],
      ['Rinderhackfleisch', 'gemischtes Hackfleisch'],
      ['Tomaten', 'passierte Tomaten'],
      ['Kochsahne', 'laktosefreie Kochsahne'],
      ['Reis', 'Milchreis'],
    ];
    for (const [a, b] of pairs) {
      expect(
        buy([
          [a, 200, 'g'],
          [b, 200, 'g'],
        ]),
        `${a} / ${b}`,
      ).toHaveLength(2);
    }
  });

  it('rechnet Stück und Gramm nie ineinander um', () => {
    expect(
      buy([
        ['Kartoffeln', 2, 'piece'],
        ['Kartoffeln', 500, 'g'],
      ]),
    ).toHaveLength(2);
  });

  it('nutzt die geplanten Portionen und rundet Angebrochenes auf', () => {
    const [need] = collectNeeds([meal(2, 4, [['Paprika', 3, 'piece']])], catalog);
    expect(need!.amount).toBe(1.5);
    expect(formatNeed(need!.amount!, need!.unit!)).toMatch(/^2/);
  });

  it('lässt übliche Vorräte weg, außer sie sind ausdrücklich gewünscht', () => {
    const needs = collectNeeds(
      [
        meal(1, 1, [
          ['Salz', null, 'none'],
          ['schwarzer Pfeffer', null, 'none'],
          ['Reis', 100, 'g'],
        ]),
      ],
      catalog,
      ['Salz', 'Pfeffer'],
    );
    const names = (skipped: string[], included: string[]) =>
      needsToBuy(needs, { skipped, included }).map((n) => n.name);
    expect(names([], [])).toEqual(['Reis']);
    const salt = needs.find((n) => n.name === 'Salz')!;
    const rice = needs.find((n) => n.name === 'Reis')!;
    expect(names([rice.key], [salt.key])).toEqual(['Salz']);
  });
});

describe('Mit der Einkaufsliste verrechnen', () => {
  it('addiert zu eigenen Mengen', () => {
    expect(combineQuantity('1 kg', [{ amount: 500, unit: 'g' }])).toBe('1,5 kg');
    expect(
      combineQuantity(null, [
        { amount: 200, unit: 'ml' },
        { amount: 250, unit: 'ml' },
      ]),
    ).toBe('450 ml');
  });
  it('lässt eigene Angaben ohne neue Menge unverändert', () => {
    expect(combineQuantity('zwei große', [{ amount: null, unit: null }])).toBe('zwei große');
  });
  it('meldet, was sich nicht verrechnen lässt', () => {
    expect(combineQuantity('1 Netz', [{ amount: 300, unit: 'g' }])).toBeUndefined();
    expect(combineQuantity('reichlich', [{ amount: 300, unit: 'g' }])).toBeUndefined();
  });
});
