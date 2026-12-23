/// <reference types="node" />
import { readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { shoppingCategories } from '../shopping';
import { articleKey, createCatalogIndex } from '../shopping-catalog';
import { quantityProfiles, quantityUnits } from '../shopping-quantities';
import { catalogSeed, foodIconPacks } from './index';

const root = dirname(createRequire(import.meta.url).resolve('food-icon-pack/package.json'));
const packageIcons = foodIconPacks.flatMap((pack) =>
  readdirSync(join(root, 'icons', pack, 'svg'))
    .filter((file) => file.endsWith('.svg'))
    .map((file) => `${pack}/${file.slice(0, -4)}`),
);
const assigned = catalogSeed
  .filter((a) => !a.sharesIcon && a.icon)
  .flatMap((a) => [a.icon!, ...a.iconVariants]);

const duplicates = (values: string[]) => [
  ...new Set(values.filter((value, index) => values.indexOf(value) !== index)),
];

describe('Basiskatalog', () => {
  it('ordnet alle 743 Icons genau einem Artikel zu', () => {
    expect(packageIcons).toHaveLength(743);
    expect(packageIcons.filter((icon) => !assigned.includes(icon))).toEqual([]);
    expect(assigned.filter((icon) => !packageIcons.includes(icon))).toEqual([]);
    expect(duplicates(assigned)).toEqual([]);
  });

  it('verweist auch bei mitbenutzten Icons nur auf vorhandene', () => {
    const shared = catalogSeed.filter((a) => a.sharesIcon).map((a) => a.icon!);
    expect(shared.filter((icon) => !packageIcons.includes(icon))).toEqual([]);
  });

  it('hat eindeutige IDs und keinen Begriff bei zwei Artikeln', () => {
    expect(duplicates(catalogSeed.map((a) => a.id))).toEqual([]);
    expect(
      duplicates(
        catalogSeed.flatMap((a) => [
          ...new Set([a.name, ...a.synonyms].map((term) => articleKey(term))),
        ]),
      ),
    ).toEqual([]);
  });

  it('füllt bei jedem Artikel alle Pflichtangaben', () => {
    for (const article of catalogSeed) {
      expect(article.id, article.name).toMatch(/^[a-z0-9_]+$/);
      expect(article.name.trim(), article.id).not.toBe('');
      expect(article.nameEn, article.id).not.toBe('');
      expect(shoppingCategories, article.id).toHaveProperty(article.category);
      expect(quantityUnits, article.id).toHaveProperty(article.unit);
      expect(quantityProfiles[article.quantityProfile].units[0], article.id).toBe(article.unit);
      expect(article.amounts.length, article.id).toBeGreaterThanOrEqual(3);
      expect(article.amounts, article.id).toEqual(
        quantityProfiles[article.quantityProfile].amounts,
      );
    }
  });

  it('findet jeden Artikel über seinen Namen und jedes Synonym', () => {
    const catalog = createCatalogIndex(catalogSeed);
    for (const article of catalogSeed) {
      for (const term of [article.name, ...article.synonyms]) {
        expect(catalog.find(term)?.article.id, term).toBe(article.id);
      }
    }
  });
});
