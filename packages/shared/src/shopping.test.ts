import { describe, expect, it } from 'vitest';
import { completeCategoryOrder, sortByStore, standardCategoryOrder } from './shopping';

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
