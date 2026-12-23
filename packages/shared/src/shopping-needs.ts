import type { RecipeContent } from './recipes';
import { ingredientAmount, portionFactor } from './recipes';
import type { ShoppingCategory } from './shopping';
import { articleKey, type CatalogArticleDto, type CatalogIndex } from './shopping-catalog';
import {
  formatQuantity,
  parseQuantity,
  quantityProfiles,
  type QuantityProfile,
  type QuantityUnit,
} from './shopping-quantities';

/**
 * Einkaufsbedarf aus Rezepten: Zutaten vieler Gerichte zusammenfassen und mit dem verrechnen,
 * was schon auf der Liste steht. Reine Rechnung ohne KI; App (Vorschau) und API nutzen dasselbe.
 */

export type ShoppingNeed = {
  /** Gleicher Schlüssel = gleiche Zutat, darf zusammengezählt werden */
  key: string;
  name: string;
  articleId: string | null;
  category: ShoppingCategory;
  /** In Grundeinheit (g, ml, Stück …); null = ohne Menge */
  amount: number | null;
  unit: QuantityUnit | null;
  /** Üblicherweise vorrätig (Einstellung des Haushalts) */
  pantry: boolean;
};

/* ---------- Gleiche Zutat? ---------- */

const stem = (key: string) => (key.length >= 5 ? key.replace(/(en|er|n|e|s)$/, '') : key);

/** Zusätze, die am Produkt nichts ändern: Schlagsahne ist Sahne, Strauchtomaten sind Tomaten */
const NEUTRAL_PREFIXES = new Set(
  'schlag suesse speise jod strauch rispen frisch trink stilles natur gemuese'.split(' '),
);
/** Synonyme des Katalogs, die beim Einkauf ein eigenes Produkt sind */
const OWN_PRODUCT = new Set(
  'cremedouble doppelrahm geschaeltetomaten bruehwuerfel gemuesebruehpulver roestzwiebeln'.split(
    ' ',
  ),
);

/**
 * Der Katalog führt Unterarten als Synonyme („Rinderhackfleisch“ → Hackfleisch), damit sie ein
 * Icon haben. Beim Zusammenzählen müssen sie getrennt bleiben. Eine Unterart erkennt man daran,
 * dass vor einem anderen Begriff desselben Artikels noch etwas steht.
 */
function variantOf(name: string, article: CatalogArticleDto): string {
  const key = articleKey(name);
  if (OWN_PRODUCT.has(key)) return key;
  const own = stem(key);
  let variant = '';
  for (const term of [article.name, ...article.synonyms]) {
    const raw = articleKey(term);
    const base = stem(raw);
    if (base.length < 3 || base === own) continue;
    let prefix = '';
    if (key.endsWith(raw)) prefix = key.slice(0, -raw.length);
    else if (own.endsWith(base)) prefix = own.slice(0, -base.length);
    // Der längste passende Begriff zählt, also der kürzeste Rest
    if (prefix && (!variant || prefix.length < variant.length)) variant = prefix;
  }
  return NEUTRAL_PREFIXES.has(variant) ? '' : variant;
}

export type IngredientIdentity = {
  key: string;
  article: CatalogArticleDto | undefined;
  /** Schreibweise für die Einkaufsliste */
  name: string;
};

/**
 * Woran eine Zutat erkannt wird. Nur genaue Treffer im Katalog zählen (Synonym, Einzahl,
 * Mehrzahl). Alles andere („laktosefreie Milch“) gilt als eigenes Produkt.
 */
export function identifyIngredient(name: string, catalog: CatalogIndex): IngredientIdentity {
  const match = catalog.find(name);
  if (match?.kind !== 'exact') {
    return { key: `name:${stem(articleKey(name))}`, article: undefined, name: name.trim() };
  }
  const variant = variantOf(name, match.article);
  return {
    key: `article:${match.article.id}${variant ? `:${variant}` : ''}`,
    article: match.article,
    name: variant ? name.trim() : match.article.name,
  };
}

/** Steht die Zutat auf der Liste der üblichen Vorräte? „Grober Pfeffer“ zählt als „Pfeffer“. */
function inPantry(name: string, key: string, pantryKeys: Set<string>, catalog: CatalogIndex) {
  if (pantryKeys.has(key)) return true;
  if (/frei|vegan/i.test(name)) return false;
  const words = name.split(/\s+/);
  return words.length > 1 && pantryKeys.has(identifyIngredient(words.at(-1)!, catalog).key);
}

/* ---------- Einheiten ---------- */

const LIQUID = new Set<QuantityProfile>(['milk', 'cream', 'oil', 'drink']);
const SPOON_ML: Partial<Record<QuantityUnit, number>> = { tbsp: 15, tsp: 5 };

/**
 * In eine Grundeinheit umrechnen, soweit das eindeutig geht. Löffel nur bei Flüssigem; „2 EL
 * Senf“ oder „1 Prise“ sagt im Laden nichts, dort zählt nur, dass man es braucht (null).
 */
function toBase(
  amount: number | null,
  unit: QuantityUnit,
  profile: QuantityProfile | undefined,
): { amount: number; unit: QuantityUnit } | null {
  if (amount === null) return null;
  switch (unit) {
    case 'kg':
      return { amount: amount * 1000, unit: 'g' };
    case 'l':
      return { amount: amount * 1000, unit: 'ml' };
    case 'none':
      return { amount, unit: 'piece' };
    case 'tbsp':
    case 'tsp':
      return profile && (LIQUID.has(profile) || quantityProfiles[profile].units[0] === 'ml')
        ? { amount: amount * SPOON_ML[unit]!, unit: 'ml' }
        : null;
    case 'pinch':
    case 'handful':
      return null;
    default:
      return { amount, unit };
  }
}

/** Menge in Grundeinheit → Text der Einkaufsliste. Angebrochenes wird aufgerundet. */
export function formatNeed(amount: number, unit: QuantityUnit): string {
  if (unit === 'g' || unit === 'ml') {
    const value = Math.ceil(Math.round(amount * 100) / 100);
    if (value < 1000) return formatQuantity(value, unit);
    return formatQuantity(value / 1000, unit === 'g' ? 'kg' : 'l');
  }
  // 1,999 aus Drittelportionen ist 2, nicht 3
  return formatQuantity(Math.ceil(Math.round(amount * 100) / 100), unit);
}

export type Amount = { amount: number | null; unit: QuantityUnit | null };

/**
 * Menge eines Artikels: eigene Angabe des Haushalts plus Bedarf aus Gerichten. `undefined`,
 * wenn sich beides nicht verrechnen lässt (z. B. „1 Netz“ und 300 g).
 */
export function combineQuantity(
  own: string | null,
  needs: readonly Amount[],
): string | null | undefined {
  const measured = needs.filter(
    (n): n is { amount: number; unit: QuantityUnit } => n.amount !== null && n.unit !== null,
  );
  if (measured.length === 0) return own;
  const unit = measured[0]!.unit;
  if (measured.some((n) => n.unit !== unit)) return undefined;
  let sum = measured.reduce((total, n) => total + n.amount, 0);
  if (own !== null) {
    const parsed = parseQuantity(own);
    const base = parsed && toBase(parsed.amount, parsed.unit, undefined);
    if (!base || base.unit !== unit) return undefined;
    sum += base.amount;
  }
  return formatNeed(sum, unit);
}

/* ---------- Zusammenfassen ---------- */

export type PlannedMeal = {
  servings: number;
  recipe: Pick<RecipeContent, 'servings' | 'ingredients'>;
};

/**
 * Zutaten mehrerer Gerichte für ihre Portionen, zusammengezählt und nach Name sortiert. Gezählt
 * wird nur die Zutatenliste, nie die Zubereitung. Lassen sich Einheiten nicht umrechnen, bleiben
 * es getrennte Zeilen; Angaben ohne Menge gehen in einer vorhandenen Menge auf.
 */
export function collectNeeds(
  meals: readonly PlannedMeal[],
  catalog: CatalogIndex,
  pantry: readonly string[] = [],
): ShoppingNeed[] {
  const pantryKeys = new Set(pantry.map((name) => identifyIngredient(name, catalog).key));
  const groups = new Map<string, ShoppingNeed>();
  for (const { servings, recipe } of meals) {
    const factor = portionFactor(servings, recipe.servings);
    for (const ingredient of recipe.ingredients) {
      const { key, article, name } = identifyIngredient(ingredient.name, catalog);
      const base = toBase(
        ingredientAmount(ingredient, factor),
        ingredient.unit,
        article?.quantityProfile ?? catalog.find(ingredient.name)?.article.quantityProfile,
      );
      const id = `${key}|${base?.unit ?? ''}`;
      const existing = groups.get(id);
      if (existing) {
        if (base) existing.amount = (existing.amount ?? 0) + base.amount;
        continue;
      }
      groups.set(id, {
        key,
        name,
        articleId: article?.id ?? null,
        category: article?.category ?? catalog.find(name)?.article.category ?? 'other',
        amount: base?.amount ?? null,
        unit: base?.unit ?? null,
        pantry: inPantry(ingredient.name, key, pantryKeys, catalog),
      });
    }
  }
  const all = [...groups.values()];
  return all
    .filter((n) => n.amount !== null || !all.some((o) => o.key === n.key && o.amount !== null))
    .sort((a, b) => a.name.localeCompare(b.name, 'de'));
}

/** Was wirklich auf die Liste kommt. `skipped`/`included` sind Schlüssel aus der Kontrolle. */
export function needsToBuy(
  needs: readonly ShoppingNeed[],
  choice: { skipped: readonly string[]; included: readonly string[] },
): ShoppingNeed[] {
  return needs.filter((n) =>
    n.pantry ? choice.included.includes(n.key) : !choice.skipped.includes(n.key),
  );
}
