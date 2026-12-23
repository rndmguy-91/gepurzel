import { describe, expect, it } from 'vitest';
import { catalogSeed } from './catalog';
import {
  canonicalName,
  catalogIcon,
  categorize,
  createCatalogIndex,
  isKnownArticle,
  profileFor,
  searchCatalog,
} from './shopping-catalog';
import { quantityProfiles } from './shopping-quantities';

const catalog = createCatalogIndex(catalogSeed);
const names = (text: string, own: Parameters<typeof searchCatalog>[3] = []) =>
  searchCatalog(text, catalog, 8, own).map((s) => s.name);

describe('Zuordnung zum Katalog', () => {
  it('ordnet bekannte Artikel einer Kategorie zu, auch mit Zusätzen', () => {
    expect(categorize('Tomaten', catalog)).toBe('produce');
    expect(categorize('Bio-Milch', catalog)).toBe('dairy');
    expect(categorize('Käse', catalog)).toBe('dairy');
    expect(categorize('Hackfleisch gemischt', catalog)).toBe('meat');
    expect(categorize('Zahnpasta', catalog)).toBe('drugstore');
    expect(categorize('Irgendwas Seltenes', catalog)).toBe('other');
    expect(categorize('Spielekonsole', catalog)).toBe('other');
  });

  it.each([
    ['Karotte', 'carrot'],
    ['Karotten', 'carrot'],
    ['Möhre', 'carrot'],
    ['MÖHREN', 'carrot'],
    ['Moehren', 'carrot'],
    ['Kartoffel', 'potato'],
    ['Porree', 'leek'],
    ['Schlagsahne', 'cream'],
    ['Lauchzwiebel', 'scallion'],
    ['Creme fraiche', 'creme_fraiche'],
    ['Crème fraîche', 'creme_fraiche'],
    ['Kohlrabis', 'kohlrabi'],
  ])('„%s“ ist %s', (name, id) => {
    expect(catalog.find(name)).toMatchObject({ kind: 'exact', article: { id } });
  });

  it('nimmt bei zusammengesetzten Wörtern das Grundwort', () => {
    expect(categorize('Zitronenreiniger', catalog)).toBe('household');
    expect(catalogIcon('Kinderschokolade', catalog)).toBe('ingredients/chocolate_chips');
    expect(catalogIcon('Bio-Möhren', catalog)).toBe('ingredients/carrot');
    expect(catalogIcon('Basmatireis', catalog)).toBe('ingredients/basmati_rice');
    expect(catalogIcon('Distelöl', catalog)).toBe('ingredients/vegetable_oil');
  });

  it('zeigt bei unsicheren Treffern kein falsches Icon', () => {
    expect(catalogIcon('Spielekonsole', catalog)).toBeNull();
    expect(catalogIcon('Toilettenpapier', catalog)).toBeNull();
    expect(catalogIcon('Zitronensäure', catalog)).toBeNull();
    expect(catalogIcon('Preis', catalog)).toBeNull();
    expect(catalogIcon('Schlauch', catalog)).toBeNull();
  });
});

describe('Vorschläge', () => {
  it('findet ohne Rücksicht auf Groß- und Kleinschreibung und Umlaute', () => {
    expect(names('kart')[0]).toBe('Kartoffeln');
    expect(names('mil')[0]).toBe('Milch');
    expect(names('kochs')[0]).toBe('Kochsahne');
    expect(names('apfel')).toContain('Apfelsaft');
    expect(names('aepf')[0]).toBe('Äpfel');
    expect(names('mohr')[0]).toBe('Möhren');
  });

  it('zeigt den passenden Begriff, aber jeden Artikel nur einmal', () => {
    expect(names('karot')[0]).toBe('Karotten');
    expect(names('porr')).toEqual(['Porree']);
    expect(names('hummus')).toEqual(['Hummus']);
    expect(names('tomatensaft')).toEqual(['Tomatensaft']);
  });

  it('bevorzugt eigene Artikel mit ihrer Kategorie, meistgenutzte zuerst', () => {
    const own = [
      { name: 'Spielekonsole', category: 'other' as const },
      { name: 'Spielkarten', category: 'household' as const },
    ];
    expect(names('spiel', own).slice(0, 2)).toEqual(['Spielekonsole', 'Spielkarten']);
    expect(
      searchCatalog('milch', catalog, 8, [{ name: 'Milch', category: 'drinks' }])[0],
    ).toMatchObject({ name: 'Milch', category: 'drinks', icon: 'ingredients/milk' });
  });

  it('nennt Katalogartikel nicht doppelt, wenn der Haushalt sie schon kennt', () => {
    expect(names('gurk', [{ name: 'Gurke', category: 'produce' }])).toEqual(
      expect.arrayContaining(['Gurke']),
    );
    expect(
      names('gurk', [{ name: 'Gurke', category: 'produce' }]).filter((n) => /^Gurken?$/.test(n)),
    ).toEqual(['Gurke']);
    // „Milchreis“ des Haushalts verdeckt nicht das allgemeinere „Reis“
    expect(names('reis', [{ name: 'Milchreis', category: 'pantry' }])).toContain('Reis');
  });
});

describe('Enter bei einem halben Wort', () => {
  const completed = (text: string) => {
    const first = searchCatalog(text, catalog)[0];
    return first?.completes ? first.name : text;
  };
  it('ergänzt häufige oder fast fertige Begriffe, aber keine seltenen', () => {
    expect(completed('Gurk')).toBe('Gurke');
    expect(completed('kart')).toBe('Kartoffeln');
    expect(completed('Schneebes')).toBe('Schneebesen');
    expect(completed('Holz')).toBe('Holz');
  });
});

describe('Mengenprofil', () => {
  it.each([
    ['Milch', 'l'],
    ['Hackfleisch', 'g'],
    ['Kochsahne', 'ml'],
    ['Kartoffeln', 'kg'],
    ['Eier', 'piece'],
    ['Petersilie', 'bunch'],
    ['Schneebesen', 'piece'],
    ['Zahnbürste', 'piece'],
    ['Spülmittel', 'bottle'],
  ])('%s → %s', (name, unit) => {
    expect(quantityProfiles[profileFor(name, catalog)].units[0]).toBe(unit);
  });
});

describe('Schreibweise', () => {
  it('kommt aus eigenen Artikeln oder dem Katalog', () => {
    expect(canonicalName('tomaten', catalog)).toBe('Tomaten');
    expect(canonicalName('karotten', catalog)).toBe('Karotten');
    expect(canonicalName('Quietscheente', catalog)).toBe('Quietscheente');
    const own = [{ name: 'Spielekonsole' }];
    expect(canonicalName('spielekonsole', catalog, own)).toBe('Spielekonsole');
    expect(isKnownArticle('Spielekonsole', catalog, own)).toBe(true);
    expect(isKnownArticle('Spielekonsole', catalog)).toBe(false);
  });
});

describe('Mengenprofil eines Artikels', () => {
  it.each([
    ['Milch', 'l', [0.5, 1, 1.5, 2, 3, 6]],
    ['Hackfleisch', 'g', [250, 400, 500, 750, 1000]],
    ['Kochsahne', 'ml', [100, 200, 250, 500]],
    ['Kartoffeln', 'kg', [0.5, 1, 1.5, 2, 2.5, 5]],
    ['Eier', 'piece', [1, 2, 4, 6, 10, 12]],
    ['Bananen', 'piece', [1, 2, 3, 4, 5, 6]],
    ['Petersilie', 'bunch', [1, 2, 3]],
    ['Schneebesen', 'piece', [1, 2, 3, 4]],
  ])('%s: %s', (name, unit, amounts) => {
    expect(catalog.find(name)?.article).toMatchObject({ unit, amounts });
  });

  it('nimmt für unbekannte Artikel ein allgemeines', () => {
    expect(profileFor('Spielekonsole', catalog)).toBe('unknown');
  });
});
