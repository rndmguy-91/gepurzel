import { type CatalogSeed } from './block';
import { drinksAndMeals } from './data-drinks-meals';
import { fresh } from './data-fresh';
import { household } from './data-household';
import { pantry } from './data-pantry';

export { foodIconPacks, type CatalogSeed, type FoodIconPack } from './block';

/**
 * Basiskatalog für alle Haushalte. Quelle für die Tabelle `catalog_articles`: Die API gleicht sie
 * beim Start ab. Eigener Einstiegspunkt `@gepurzel/shared/catalog`, damit die Daten nicht im
 * JavaScript der Web-App landen; die App lädt den Katalog über `GET /api/shopping/catalog`.
 */
export const catalogSeed: CatalogSeed[] = [...fresh, ...pantry, ...drinksAndMeals, ...household];
