import { describe, expect, it } from 'vitest';
import { categorize, quantitySuggestions, searchCatalog } from './shopping';

describe('Einkaufskatalog', () => {
  it('ordnet bekannte Artikel einer Kategorie zu, auch mit Zusätzen', () => {
    expect(categorize('Tomaten')).toBe('produce');
    expect(categorize('Bio-Milch')).toBe('dairy');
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
