import { describe, expect, it } from 'vitest';
import type {
  DraftDay,
  MealDraft,
  MealEntryDto,
  RecipeContent,
  RecipeIngredient,
  RecipeSummaryDto,
  StepSegment,
} from '@gepurzel/shared';
import { addToDraft, isChanged, isDraft, putDay, withSaved } from './draftStore';
import { filterRecipes, recipeFacts } from './format';
import { defaultList } from './ListSelect';
import { parseIngredient } from './RecipeEditor';
import { newReference, tidy, usedShare } from './stepDom';
import { dayList, daysBetween, dayTitle, rangeTitle } from './week';

const cream: RecipeIngredient = {
  id: 'sahne',
  articleId: null,
  name: 'Kochsahne',
  amount: 200,
  unit: 'ml',
  note: null,
  scalable: true,
};
const ref = (share?: number, mention?: boolean): StepSegment => ({
  type: 'ingredient',
  ingredientId: 'sahne',
  ...(share ? { share } : {}),
  ...(mention ? { mention } : {}),
});

describe('Zubereitung im Editor', () => {
  it('gibt der nächsten Nennung den Rest, danach nur noch den Namen', () => {
    expect(newReference(cream, [])).toEqual(ref());
    const used = [{ content: [ref(0.75)] }];
    expect(usedShare(used, 'sahne')).toBe(0.75);
    expect(newReference(cream, used)).toEqual(ref(0.25));
    expect(newReference(cream, [{ content: [ref()] }])).toEqual(ref(undefined, true));
    expect(newReference(cream, [{ content: [ref(undefined, true)] }])).toEqual(ref());
  });

  it('verbindet Texte und entfernt unsichtbare Zeichen', () => {
    expect(
      tidy([
        { type: 'text', value: 'Gib\u00a0' },
        { type: 'text', value: 'nun ' },
        ref(),
        { type: 'text', value: '\u200b' },
      ]),
    ).toEqual([{ type: 'text', value: 'Gib nun ' }, ref()]);
  });

  it('liest Zutaten aus einer Zeile', () => {
    expect(parseIngredient('500 g Kartoffeln')).toMatchObject({
      name: 'Kartoffeln',
      amount: 500,
      unit: 'g',
    });
    expect(parseIngredient('2 EL Senf')).toMatchObject({ name: 'Senf', amount: 2, unit: 'tbsp' });
    expect(parseIngredient('3 Eier')).toMatchObject({ name: 'Eier', amount: 3, unit: 'piece' });
    expect(parseIngredient('Salz')).toMatchObject({ name: 'Salz', amount: null, unit: 'none' });
    expect(parseIngredient('  ')).toBeNull();
  });
});

describe('Wochenplan', () => {
  it('beschriftet Wochen auch über den Monatswechsel', () => {
    expect(daysBetween('2027-02-27', '2027-03-02')).toHaveLength(4);
  });

  it('nimmt eine andere Liste, wenn es die Standardliste nicht mehr gibt', () => {
    const lists = [{ id: 'a' }, { id: 'b' }];
    expect(defaultList(lists, 'b')).toBe('b');
    expect(defaultList(lists, 'weg')).toBe('a');
    expect(defaultList([], 'weg')).toBeNull();
  });

  it('betitelt Woche und Tage', () => {
    expect(rangeTitle('2026-12-21', '2026-12-27')).toBe('21. – 27. Dez.');
    expect(rangeTitle('2026-12-28', '2027-01-03')).toBe('28. Dez. – 3. Jan.');
    expect(dayTitle('2026-12-21')).toBe('Montag · 21.12.');
    expect(dayList(['2026-12-22', '2026-12-24'])).toBe('Di, Do');
  });

  const meal = (title: string) => ({
    recipeId: null,
    imageId: null,
    recipe: { title } as RecipeContent,
  });
  const day = (date: string, title: string): DraftDay => ({ date, servings: 2, meal: meal(title) });
  const draft = (days: DraftDay[]): MealDraft => ({
    id: 'd',
    from: '2027-03-01',
    to: '2027-03-07',
    shoppingListId: 'standard',
    wishes: '',
    days,
    skipped: [],
    included: [],
  });

  it('ändert im Entwurf nur den gewählten Tag', () => {
    const days = [day('2027-03-01', 'A'), day('2027-03-03', 'B')];
    expect(putDay(days, day('2027-03-03', 'C'))[0]).toBe(days[0]);
    const added = addToDraft(draft(days), {
      from: '2027-03-01',
      to: '2027-03-07',
      days: [day('2027-03-02', 'Neu'), { date: '2027-03-04', servings: 2, meal: null }],
    });
    expect(added.days.map((d) => d.meal?.recipe.title)).toEqual(['A', 'Neu', 'B']);
  });

  const entry = (id: string, date: string): MealEntryDto => ({
    id,
    date,
    servings: 4,
    recipeId: 'r',
    recipe: { title: id } as RecipeContent,
    imageId: null,
    outdated: false,
    shoppingListId: 'woche',
    skipped: ['reis'],
    included: [],
  });

  it('nimmt den übernommenen Plan dazu und merkt sich, was ersetzt wird', () => {
    const merged = withSaved(draft([day('2027-03-02', 'Neu')]), [
      entry('mo', '2027-03-01'),
      entry('di', '2027-03-02'),
    ]);
    expect(merged.days.map((d) => d.entryId ?? d.meal?.recipe.title)).toEqual(['mo', 'Neu']);
    expect(merged.base?.map((b) => b.id)).toEqual(['mo', 'di']);
    expect(merged).toMatchObject({ shoppingListId: 'woche', skipped: ['reis'] });
  });

  it('erkennt, ob ein Plan beim Bearbeiten geändert wurde', () => {
    const saved = [entry('mo', '2027-03-01'), entry('di', '2027-03-02')];
    const open = withSaved(draft([]), saved);
    expect(isChanged(open, saved)).toBe(false);
    expect(isChanged({ ...open, days: open.days.slice(1) }, saved)).toBe(true);
    expect(isChanged({ ...open, skipped: [...open.skipped, 'salz'] }, saved)).toBe(true);
    expect(isChanged({ ...open, days: putDay(open.days, day('2027-03-02', 'Neu')) }, saved)).toBe(
      true,
    );
  });

  it('verwirft unbrauchbare gespeicherte Entwürfe', () => {
    expect(isDraft(null)).toBe(false);
    expect(isDraft({ id: 'x', from: 'a', to: 'b', days: [] })).toBe(false);
    expect(isDraft({ id: 'x', from: 'a', to: 'b', days: [], skipped: [], included: [] })).toBe(
      true,
    );
  });
});

describe('Rezepte', () => {
  const recipe = (title: string, ingredientNames: string[]): RecipeSummaryDto => ({
    id: title,
    title,
    description: null,
    servings: 2,
    minutes: 75,
    kcalPerServing: 600,
    diet: 'meat',
    imageId: null,
    rating: null,
    ingredientNames,
  });

  it('findet nach Name und Zutat', () => {
    const all = [recipe('Curry', ['Hähnchenbrust', 'Reis']), recipe('Suppe', ['Linsen'])];
    expect(filterRecipes(all, 'hähnchen').map((r) => r.title)).toEqual(['Curry']);
    expect(filterRecipes(all, 'reis linsen')).toEqual([]);
    expect(filterRecipes(all, ' ')).toHaveLength(2);
  });

  it('fasst Zeit, Kalorien und Ernährung zusammen', () => {
    expect(recipeFacts(recipe('Curry', []))).toEqual(['1 Std. 15 Min.', '600 kcal', 'Mit Fleisch']);
  });
});
