import { describe, expect, it } from 'vitest';
import {
  customQuantity,
  formatQuantity,
  parseAmount,
  parseShoppingInput,
  quantitySuggestions,
  shortQuantity,
} from './shopping-quantities';

describe('parseShoppingInput', () => {
  it.each([
    ['2 kg Kartoffeln', 'Kartoffeln', '2 kg'],
    ['500 g Hackfleisch', 'Hackfleisch', '500 g'],
    ['500g Hackfleisch', 'Hackfleisch', '500 g'],
    ['3x Joghurt', 'Joghurt', '3'],
    ['Milch 2 l', 'Milch', '2 l'],
    ['Milch 1.5 Liter', 'Milch', '1,5 l'],
    ['Eier 10', 'Eier', '10'],
    ['4 Stück Bananen', 'Bananen', '4 Stück'],
    ['1,5 l Cola', 'Cola', '1,5 l'],
    ['2 Packungen Spaghetti', 'Spaghetti', '2 Packungen'],
    ['2 Tüten Chips', 'Chips', '2 Tüten'],
    ['Tomaten', 'Tomaten', null],
    ['7up', '7up', null],
  ])('„%s“ → %s, %s', (text, name, quantity) => {
    expect(parseShoppingInput(text)).toEqual({ name, quantity });
  });
});

describe('Eigene Menge', () => {
  it('liest Dezimalzahlen mit Komma und Punkt', () => {
    expect(parseAmount('1,5')).toBe(1.5);
    expect(parseAmount('1.5')).toBe(1.5);
    expect(parseAmount(' 12 ')).toBe(12);
    expect(parseAmount('0')).toBeNull();
    expect(parseAmount('1,5,2')).toBeNull();
    expect(parseAmount('viel')).toBeNull();
  });

  it('ergänzt die passende Einheit, lässt eigene Angaben aber stehen', () => {
    expect(customQuantity('2,5', 'kilo')).toBe('2,5 kg');
    expect(customQuantity('800', 'kilo')).toBe('800 g');
    expect(customQuantity('300', 'meat')).toBe('300 g');
    expect(customQuantity('2', 'meat')).toBe('2 kg');
    expect(customQuantity('4', 'milk')).toBe('4 l');
    expect(customQuantity('2', 'pack')).toBe('2 Packungen');
    expect(customQuantity('2 Netze', 'kilo')).toBe('2 Netze');
    expect(customQuantity('ein paar', 'piece')).toBe('ein paar');
    expect(customQuantity('  ', 'piece')).toBeNull();
  });

  it('bildet Einzahl und Mehrzahl', () => {
    expect(formatQuantity(1, 'jar')).toBe('1 Glas');
    expect(formatQuantity(2, 'jar')).toBe('2 Gläser');
    expect(formatQuantity(0.5, 'l')).toBe('0,5 l');
  });
});

describe('Mengenvorschläge', () => {
  it('enthalten die geläufige Einheit gleich mit', () => {
    expect(quantitySuggestions('kilo')).toEqual([
      '500 g',
      '1 kg',
      '1,5 kg',
      '2 kg',
      '2,5 kg',
      '5 kg',
    ]);
    expect(quantitySuggestions('meat')).toEqual(['250 g', '400 g', '500 g', '750 g', '1 kg']);
    expect(quantitySuggestions('cream')).toEqual(['100 ml', '200 ml', '250 ml', '500 ml']);
    expect(quantitySuggestions('milk')[0]).toBe('0,5 l');
  });
});

describe('Kurzform auf der Kachel', () => {
  it.each([
    ['500 g', '500 g'],
    ['1,5 kg', '1,5 kg'],
    ['3 Stück', '3 Stk.'],
    ['2 Packungen', '2 Pack.'],
    ['1 Bund', '1 Bund'],
    ['2 Kisten', '2 Kisten'],
    ['1 Dose', '1 Dose'],
    ['3', '3'],
    ['ein paar reife', 'ein paar reife'],
  ])('%s → %s', (text, short) => {
    expect(shortQuantity(text)).toBe(short);
  });
});
