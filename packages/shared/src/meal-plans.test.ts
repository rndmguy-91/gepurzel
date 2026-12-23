import { describe, expect, it } from 'vitest';
import {
  defaultMealSettings,
  isoWeek,
  mealForTonight,
  mealPlanGenerateSchema,
  mealSettingsSchema,
  moveDraftMeal,
  violatedRestriction,
  weekDays,
  weekStart,
} from './meal-plans';

describe('Wochen', () => {
  it('beginnt am Montag, auch über den Jahreswechsel', () => {
    expect(weekStart('2027-01-03')).toBe('2026-12-28');
    expect(isoWeek('2027-01-03')).toBe(53);
    expect(isoWeek('2027-01-04')).toBe(1);
    expect(weekDays('2026-12-28').at(-1)).toBe('2027-01-03');
  });
});

describe('Heute gibt es', () => {
  const entries = [{ date: '2026-12-24' }, { date: '2026-12-23' }];
  const at = (d: number, h: number, m = 0) => new Date(2026, 11, d, h, m);
  it('erscheint ab 17 Uhr und wechselt um Mitternacht', () => {
    expect(mealForTonight(entries, at(23, 16, 59))).toBeUndefined();
    expect(mealForTonight(entries, at(23, 17))?.date).toBe('2026-12-23');
    expect(mealForTonight(entries, at(23, 23, 59))?.date).toBe('2026-12-23');
    expect(mealForTonight(entries, at(24, 0))).toBeUndefined();
    expect(mealForTonight(entries, at(25, 18))).toBeUndefined();
  });
});

describe('Entwurf', () => {
  it('tauscht nur die beiden betroffenen Tage', () => {
    const day = (date: string, servings: number) => ({ date, servings, meal: null });
    const days = [day('2026-12-21', 1), day('2026-12-22', 2), day('2026-12-23', 3)];
    const moved = moveDraftMeal(days, '2026-12-21', '2026-12-23');
    expect(moved.map((d) => d.servings)).toEqual([3, 2, 1]);
    expect(moved[1]).toBe(days[1]);
    expect(moveDraftMeal(days, '2026-12-21', '2026-12-25').map((d) => d.date)).toEqual([
      '2026-12-22',
      '2026-12-23',
      '2026-12-25',
    ]);
  });
  it('prüft den Zeitraum', () => {
    const input = (date: string) => ({
      from: '2026-12-21',
      to: '2026-12-27',
      days: [{ date, servings: 2 }],
    });
    expect(mealPlanGenerateSchema.safeParse(input('2026-12-22')).success).toBe(true);
    expect(mealPlanGenerateSchema.safeParse(input('2026-12-28')).success).toBe(false);
  });
});

describe('Vorgaben', () => {
  it('hat gültige Standardwerte', () => {
    expect(mealSettingsSchema.parse(defaultMealSettings)).toEqual(defaultMealSettings);
  });
  it('erkennt verbotene Zutaten', () => {
    const of = (name: string) => ({
      ingredients: [
        {
          id: 'a',
          articleId: null,
          name,
          amount: null,
          unit: 'none' as const,
          note: null,
          scalable: true,
        },
      ],
    });
    expect(violatedRestriction(of('Sojasoße'), ['Soja vermeiden'])?.ingredient).toBe('Sojasoße');
    expect(violatedRestriction(of('Reis'), ['Soja vermeiden'])).toBeUndefined();
    expect(violatedRestriction(of('glutenfreie Nudeln'), ['Kein Gluten'])).toBeUndefined();
  });
});
