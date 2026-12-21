import { describe, expect, it } from 'vitest';
import {
  canonicalName,
  categorize,
  completeCategoryOrder,
  isKnownArticle,
  parseShoppingInput,
  quantitySuggestions,
  searchCatalog,
  sortByStore,
  standardCategoryOrder,
} from './shopping';

describe('Einkaufskatalog', () => {
  it('ordnet bekannte Artikel einer Kategorie zu, auch mit Zusätzen', () => {
    expect(categorize('Tomaten')).toBe('produce');
    expect(categorize('Bio-Milch')).toBe('dairy');
    expect(categorize('Käse')).toBe('dairy');
    expect(categorize('Hackfleisch gemischt')).toBe('meat');
    expect(categorize('Irgendwas Seltenes')).toBe('other');
  });

  it('findet Vorschläge ohne Rücksicht auf Groß- und Kleinschreibung und Umlaute', () => {
    expect(searchCatalog('kart')[0]?.name).toBe('Kartoffeln');
    expect(searchCatalog('apfel').map((e) => e.name)).toContain('Apfelsaft');
    expect(searchCatalog('aepf')[0]?.name).toBe('Äpfel');
  });

  it('schlägt Mengen passend zur Art des Artikels vor', () => {
    expect(quantitySuggestions('Hackfleisch')).toContain('500 g');
    expect(quantitySuggestions('Milch')).toContain('1 l');
    expect(quantitySuggestions('Unbekannt')).toContain('2');
  });
});

describe('parseShoppingInput', () => {
  it.each([
    ['2 kg Kartoffeln', 'Kartoffeln', '2 kg'],
    ['500g Hackfleisch', 'Hackfleisch', '500 g'],
    ['3x Joghurt', 'Joghurt', '3'],
    ['Milch 2 l', 'Milch', '2 l'],
    ['Eier 10', 'Eier', '10'],
    ['1,5 l Cola', 'Cola', '1,5 l'],
    ['2 Packungen Spaghetti', 'Spaghetti', '2 Packungen'],
    ['Tomaten', 'Tomaten', null],
    ['7up', '7up', null],
  ])('„%s“ → %s, %s', (text, name, quantity) => {
    expect(parseShoppingInput(text)).toEqual({ name, quantity });
  });

  it('übernimmt die Schreibweise aus dem Katalog', () => {
    expect(canonicalName('tomaten')).toBe('Tomaten');
    expect(canonicalName('Hafer-Drink')).toBe('Hafer-Drink');
  });
});

describe('eigene Artikel', () => {
  it('schlägt selbst eingetragene Begriffe vor und übernimmt ihre Schreibweise', () => {
    const own = [{ name: 'Spielekonsole', category: 'other' as const }];
    expect(searchCatalog('spiel', 8, own)[0]).toEqual({ name: 'Spielekonsole', category: 'other' });
    expect(canonicalName('spielekonsole', own)).toBe('Spielekonsole');
    expect(isKnownArticle('Spielekonsole', own)).toBe(true);
    expect(isKnownArticle('Spielekonsole')).toBe(false);
  });

  it('nennt Katalogartikel nicht doppelt, wenn der Haushalt sie schon kennt', () => {
    const own = [{ name: 'Gurke', category: 'produce' as const }];
    expect(searchCatalog('gurk', 8, own).filter((s) => s.name === 'Gurke')).toHaveLength(1);
  });
});

describe('Märkte', () => {
  it('ergänzt fehlende Kategorien und entfernt unbekannte', () => {
    const order = completeCategoryOrder(['drinks', 'gibtsnicht', 'produce']);
    expect(order.slice(0, 3)).toEqual(['drinks', 'produce', 'bakery']);
    expect(order).toHaveLength(standardCategoryOrder.length);
  });

  it('sortiert Artikel nach der Laufreihenfolge, innerhalb der Kategorie alphabetisch', () => {
    const items = [
      { name: 'Wasser', category: 'drinks' },
      { name: 'Tomaten', category: 'produce' },
      { name: 'Äpfel', category: 'produce' },
      { name: 'Pizza', category: 'frozen' },
    ];
    expect(sortByStore(items, standardCategoryOrder).map((i) => i.name)).toEqual([
      'Äpfel',
      'Tomaten',
      'Wasser',
      'Pizza',
    ]);
    expect(sortByStore(items, ['frozen']).map((i) => i.name)[0]).toBe('Pizza');
  });
});
