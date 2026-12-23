import { describe, expect, it } from 'vitest';
import { catalogSeed } from './catalog';
import { createCatalogIndex, searchCatalog } from './shopping-catalog';
import { articleSymbols, isKnownIcon, searchIcons } from './shopping-icons';

const catalog = createCatalogIndex(catalogSeed);

describe('Icon-Auswahl', () => {
  it('zeigt ohne Suche jedes Icon genau einmal: alle 743 Food-Icons und die Symbole', () => {
    const icons = searchIcons('', catalog).map((c) => c.icon);
    expect(new Set(icons).size).toBe(icons.length);
    expect(icons).toHaveLength(743 + Object.keys(articleSymbols).length);
    expect(icons[0]).toMatch(/^symbol\//);
  });

  it('findet über Namen, Synonyme und Suchbegriffe', () => {
    expect(searchIcons('karotte', catalog)[0]?.icon).toBe('ingredients/carrot');
    expect(searchIcons('spielekonsole', catalog)[0]?.icon).toBe('symbol/game');
    expect(searchIcons('schraub', catalog)[0]?.icon).toBe('symbol/wrench');
    expect(searchIcons('qqq', catalog)).toEqual([]);
  });

  it('kennt nur vorhandene Icons', () => {
    expect(isKnownIcon('ingredients/carrot', catalog)).toBe(true);
    expect(isKnownIcon('symbol/game', catalog)).toBe(true);
    expect(isKnownIcon('symbol/toString', catalog)).toBe(false);
    expect(isKnownIcon('../../geheim', catalog)).toBe(false);
  });

  it('steht bei eigenen Artikeln auch in den Vorschlägen', () => {
    const own = [{ name: 'Spielekonsole', category: 'other' as const, icon: 'symbol/game' }];
    expect(searchCatalog('spielek', catalog, 8, own)[0]?.icon).toBe('symbol/game');
  });
});
