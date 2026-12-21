import { z } from 'zod';

/** Kategorien der Einkaufsliste. Farben kommen aus den Design-Tokens (--color-category-*). */
export const shoppingCategories = {
  produce: 'Obst & Gemüse',
  bakery: 'Brot & Backwaren',
  dairy: 'Milch, Käse & Eier',
  meat: 'Fleisch & Fisch',
  pantry: 'Nudeln, Reis & Vorrat',
  spices: 'Gewürze & Saucen',
  frozen: 'Tiefkühl',
  drinks: 'Getränke',
  sweets: 'Süßes & Snacks',
  household: 'Haushalt',
  drugstore: 'Drogerie',
  other: 'Sonstiges',
} as const;
export type ShoppingCategory = keyof typeof shoppingCategories;
export const shoppingCategoryIds = Object.keys(shoppingCategories) as ShoppingCategory[];

/** Typische Mengen je Art von Artikel, als Vorschläge unter dem Eingabefeld. */
export const quantityProfiles = {
  piece: ['1', '2', '3', '4', '6', '10'],
  weight: ['100 g', '250 g', '500 g', '1 kg', '2 kg'],
  meat: ['200 g', '400 g', '500 g', '1 kg'],
  pack: ['1 Packung', '2 Packungen', '3 Packungen'],
  liquid: ['1 l', '2 l', '1 Flasche', '6 Flaschen', '1 Kiste'],
  bunch: ['1 Bund', '2 Bund'],
  can: ['1 Dose', '2 Dosen', '4 Dosen'],
  glass: ['1 Glas', '2 Gläser'],
  net: ['1 Netz', '1 kg', '2 kg'],
} as const;
export type QuantityProfile = keyof typeof quantityProfiles;

type CatalogEntry = { name: string; category: ShoppingCategory; profile: QuantityProfile };

const c = (category: ShoppingCategory, profile: QuantityProfile, names: string[]): CatalogEntry[] =>
  names.map((name) => ({ name, category, profile }));

/** Kleiner Katalog häufiger Artikel für Vorschläge und automatische Kategorien. */
export const shoppingCatalog: CatalogEntry[] = [
  ...c('produce', 'piece', [
    'Äpfel',
    'Bananen',
    'Birnen',
    'Orangen',
    'Zitronen',
    'Limetten',
    'Avocado',
    'Gurke',
    'Paprika',
    'Zucchini',
    'Aubergine',
    'Brokkoli',
    'Blumenkohl',
    'Salat',
    'Eisbergsalat',
    'Kohlrabi',
    'Mango',
    'Ananas',
    'Kiwi',
    'Knoblauch',
    'Lauch',
    'Frühlingszwiebeln',
  ]),
  ...c('produce', 'net', ['Kartoffeln', 'Zwiebeln', 'Rote Zwiebeln', 'Möhren', 'Süßkartoffeln']),
  ...c('produce', 'weight', [
    'Tomaten',
    'Cherrytomaten',
    'Champignons',
    'Weintrauben',
    'Erdbeeren',
    'Heidelbeeren',
    'Himbeeren',
    'Spinat',
    'Rucola',
    'Feldsalat',
    'Ingwer',
    'Bohnen',
  ]),
  ...c('produce', 'bunch', [
    'Petersilie',
    'Basilikum',
    'Schnittlauch',
    'Koriander',
    'Dill',
    'Radieschen',
  ]),
  ...c('bakery', 'piece', [
    'Brot',
    'Vollkornbrot',
    'Toastbrot',
    'Brötchen',
    'Baguette',
    'Croissants',
    'Laugenbrezeln',
    'Wraps',
    'Knäckebrot',
  ]),
  ...c('dairy', 'liquid', ['Milch', 'Hafermilch', 'Sahne', 'Buttermilch']),
  ...c('dairy', 'pack', [
    'Käse',
    'Butter',
    'Joghurt',
    'Quark',
    'Frischkäse',
    'Schmand',
    'Saure Sahne',
    'Mozzarella',
    'Feta',
    'Parmesan',
    'Gouda',
    'Emmentaler',
    'Reibekäse',
    'Käseaufschnitt',
    'Margarine',
    'Skyr',
    'Hüttenkäse',
    'Halloumi',
  ]),
  ...c('dairy', 'piece', ['Eier']),
  ...c('meat', 'meat', [
    'Hackfleisch',
    'Hähnchenbrust',
    'Hähnchenschenkel',
    'Putenbrust',
    'Schnitzel',
    'Rindersteak',
    'Gulasch',
    'Bratwurst',
    'Lachs',
    'Thunfisch',
    'Garnelen',
    'Fischstäbchen',
  ]),
  ...c('meat', 'pack', ['Schinken', 'Salami', 'Speck', 'Wiener Würstchen', 'Aufschnitt']),
  ...c('pantry', 'pack', [
    'Nudeln',
    'Spaghetti',
    'Penne',
    'Lasagneplatten',
    'Reis',
    'Basmatireis',
    'Couscous',
    'Haferflocken',
    'Müsli',
    'Cornflakes',
    'Mehl',
    'Zucker',
    'Puderzucker',
    'Backpulver',
    'Hefe',
    'Linsen',
    'Bulgur',
    'Semmelbrösel',
    'Gemüsebrühe',
    'Kaffee',
    'Tee',
    'Kakao',
  ]),
  ...c('pantry', 'can', [
    'Kidneybohnen',
    'Kichererbsen',
    'Mais',
    'Passierte Tomaten',
    'Gehackte Tomaten',
    'Kokosmilch',
  ]),
  ...c('pantry', 'glass', [
    'Honig',
    'Marmelade',
    'Nutella',
    'Erdnussbutter',
    'Oliven',
    'Gewürzgurken',
  ]),
  ...c('spices', 'glass', [
    'Salz',
    'Pfeffer',
    'Paprikapulver',
    'Curry',
    'Oregano',
    'Zimt',
    'Senf',
    'Ketchup',
    'Mayonnaise',
    'Sojasauce',
    'Olivenöl',
    'Sonnenblumenöl',
    'Essig',
    'Balsamico',
    'Tomatenmark',
    'Pesto',
    'Brühe',
  ]),
  ...c('frozen', 'pack', [
    'Pizza',
    'Pommes',
    'Rahmspinat',
    'Erbsen',
    'Eis',
    'Tiefkühlgemüse',
    'Kräuter TK',
  ]),
  ...c('drinks', 'liquid', [
    'Wasser',
    'Mineralwasser',
    'Apfelschorle',
    'Orangensaft',
    'Apfelsaft',
    'Cola',
    'Limonade',
    'Bier',
    'Weißwein',
    'Rotwein',
    'Sekt',
    'Eistee',
  ]),
  ...c('sweets', 'pack', [
    'Schokolade',
    'Chips',
    'Kekse',
    'Gummibärchen',
    'Nüsse',
    'Salzstangen',
    'Popcorn',
    'Müsliriegel',
  ]),
  ...c('household', 'pack', [
    'Toilettenpapier',
    'Küchenrolle',
    'Spülmittel',
    'Spülmaschinentabs',
    'Waschmittel',
    'Weichspüler',
    'Müllbeutel',
    'Gelbe Säcke',
    'Alufolie',
    'Frischhaltefolie',
    'Backpapier',
    'Schwämme',
    'Allzweckreiniger',
    'Batterien',
    'Taschentücher',
  ]),
  ...c('drugstore', 'pack', [
    'Zahnpasta',
    'Zahnbürste',
    'Duschgel',
    'Shampoo',
    'Spülung',
    'Deo',
    'Seife',
    'Handcreme',
    'Sonnencreme',
    'Rasierer',
    'Wattepads',
    'Pflaster',
  ]),
];

/** Vergleichsschlüssel für Artikelnamen: klein, Umlaute ausgeschrieben, nur Buchstaben/Ziffern. */
export function articleKey(text: string): string {
  return normalize(text);
}

function normalize(text: string): string {
  return text
    .toLowerCase()
    .replaceAll('ä', 'ae')
    .replaceAll('ö', 'oe')
    .replaceAll('ü', 'ue')
    .replaceAll('ß', 'ss')
    .replace(/[^a-z0-9]/g, '');
}

/** Findet den passenden Katalogeintrag: zuerst exakt, dann der längste enthaltene Begriff. */
export function findCatalogEntry(name: string): CatalogEntry | undefined {
  const query = normalize(name);
  if (!query) return undefined;
  const exact = shoppingCatalog.find((entry) => normalize(entry.name) === query);
  if (exact) return exact;
  return shoppingCatalog
    .filter((entry) => {
      const n = normalize(entry.name);
      return n.length >= 3 && query.includes(n);
    })
    .sort((a, b) => b.name.length - a.name.length)[0];
}

export function categorize(name: string): ShoppingCategory {
  return findCatalogEntry(name)?.category ?? 'other';
}

export function quantitySuggestions(name: string): readonly string[] {
  return quantityProfiles[findCatalogEntry(name)?.profile ?? 'piece'];
}

type Suggestion = { name: string; category: ShoppingCategory };

/**
 * Vorschläge beim Tippen: Wortanfang vor Treffern mitten im Wort, höchstens `limit`.
 * `own` sind die Artikel des Haushalts (meistgenutzte zuerst); sie gehen dem Katalog vor,
 * so tauchen auch selbst eingetragene Begriffe wie „Spielekonsole“ wieder auf.
 */
export function searchCatalog(text: string, limit = 8, own: Suggestion[] = []): Suggestion[] {
  const query = normalize(text);
  if (!query) return [];
  const starts: Suggestion[] = [];
  const contains: Suggestion[] = [];
  const seen = new Set<string>();
  for (const entry of [...own, ...shoppingCatalog]) {
    const n = normalize(entry.name);
    if (seen.has(n)) continue;
    seen.add(n);
    if (n.startsWith(query)) starts.push({ name: entry.name, category: entry.category });
    else if (n.includes(query)) contains.push({ name: entry.name, category: entry.category });
  }
  return [...starts, ...contains].slice(0, limit);
}

const UNITS: Record<string, string> = {
  g: 'g',
  gr: 'g',
  gramm: 'g',
  kg: 'kg',
  ml: 'ml',
  cl: 'cl',
  l: 'l',
  liter: 'l',
  x: '',
  stk: '',
  stück: '',
  pck: 'Packung',
  pkg: 'Packung',
  packung: 'Packung',
  packungen: 'Packungen',
  dose: 'Dose',
  dosen: 'Dosen',
  flasche: 'Flasche',
  flaschen: 'Flaschen',
  bund: 'Bund',
  glas: 'Glas',
  gläser: 'Gläser',
  becher: 'Becher',
  tüte: 'Tüte',
  tüten: 'Tüten',
  netz: 'Netz',
  kiste: 'Kiste',
  kisten: 'Kisten',
  rolle: 'Rolle',
  rollen: 'Rollen',
};
const NUMBER = String.raw`(\d+(?:[.,]\d+)?)`;
const UNIT = `(${Object.keys(UNITS)
  .sort((a, b) => b.length - a.length)
  .join('|')})?`;
const LEADING = new RegExp(String.raw`^${NUMBER}\s*${UNIT}\.?\s+(.+)$`, 'iu');
const TRAILING = new RegExp(String.raw`^(.+?)\s+${NUMBER}\s*${UNIT}\.?$`, 'iu');

function formatQuantity(amount: string, unit: string | undefined): string {
  const normalizedUnit = UNITS[(unit ?? '').toLowerCase()] ?? '';
  return normalizedUnit ? `${amount} ${normalizedUnit}` : amount;
}

/**
 * Trennt Menge und Artikel in einer Eingabe wie „2 kg Kartoffeln“, „500g Hack“,
 * „3x Joghurt“ oder „Milch 2 l“. Ohne erkennbare Menge bleibt der Text unverändert.
 */
export function parseShoppingInput(text: string): { name: string; quantity: string | null } {
  const input = text.trim().replace(/\s+/g, ' ');
  const leading = LEADING.exec(input);
  if (leading)
    return { name: leading[3]!.trim(), quantity: formatQuantity(leading[1]!, leading[2]) };
  const trailing = TRAILING.exec(input);
  if (trailing) {
    return { name: trailing[1]!.trim(), quantity: formatQuantity(trailing[2]!, trailing[3]) };
  }
  return { name: input, quantity: null };
}

/** Schreibweise aus eigenen Artikeln oder dem Katalog übernehmen, wenn der Name genau so vorkommt. */
export function canonicalName(name: string, own: { name: string }[] = []): string {
  const query = normalize(name);
  return (
    [...own, ...shoppingCatalog].find((entry) => normalize(entry.name) === query)?.name ?? name
  );
}

/** Ist der Name (bis auf Schreibweise) bekannt, eigener Artikel oder Katalog? */
export function isKnownArticle(name: string, own: { name: string }[] = []): boolean {
  const query = normalize(name);
  return [...own, ...shoppingCatalog].some((entry) => normalize(entry.name) === query);
}

/* ---------- Einkaufslisten ---------- */

/** Name der Liste, die ein Haushalt zum Start bekommt */
export const defaultShoppingListName = 'Einkaufsliste';

export const shoppingListInputSchema = z.object({
  name: z.string().trim().min(1, 'Bitte einen Namen für die Liste angeben').max(60),
});
export type ShoppingListInput = z.input<typeof shoppingListInputSchema>;

export type ShoppingListDto = {
  id: string;
  name: string;
  /** Anzahl noch nicht gekaufter Artikel */
  openCount: number;
};

/* ---------- Märkte ---------- */

/** Übliche Laufreihenfolge in einem deutschen Supermarkt: frisch zuerst, Tiefkühl zum Schluss. */
export const standardCategoryOrder: ShoppingCategory[] = [
  'produce',
  'bakery',
  'meat',
  'dairy',
  'pantry',
  'spices',
  'sweets',
  'drinks',
  'drugstore',
  'household',
  'frozen',
  'other',
];

/** Märkte, die ein neuer Haushalt zum Start bekommt. */
export const defaultStoreNames = ['Standard', 'REWE Andernach', 'HIT Andernach'] as const;

/**
 * Vollständige Reihenfolge für einen Markt: gespeicherte Reihenfolge, unbekannte Einträge
 * entfernt, später hinzugekommene Kategorien in Standardreihenfolge hinten angehängt.
 */
export function completeCategoryOrder(order: readonly string[]): ShoppingCategory[] {
  const known = order.filter((c): c is ShoppingCategory => c in shoppingCategories);
  const unique = [...new Set(known)];
  return [...unique, ...standardCategoryOrder.filter((c) => !unique.includes(c))];
}

/** Sortiert Artikel nach der Laufreihenfolge eines Markts, innerhalb einer Kategorie nach Name. */
export function sortByStore<T extends { category: string; name: string }>(
  items: readonly T[],
  order: readonly string[],
): T[] {
  const full = completeCategoryOrder(order);
  const rank = (category: string) => {
    const index = full.indexOf(category as ShoppingCategory);
    return index === -1 ? full.length : index;
  };
  return [...items].sort(
    (a, b) => rank(a.category) - rank(b.category) || a.name.localeCompare(b.name, 'de'),
  );
}

const categoryEnum = z.enum(shoppingCategoryIds as [ShoppingCategory, ...ShoppingCategory[]]);

export const shoppingStoreInputSchema = z.object({
  name: z.string().trim().min(1, 'Bitte einen Namen für den Markt angeben').max(60),
  categoryOrder: z
    .array(categoryEnum)
    .max(shoppingCategoryIds.length)
    .refine((order) => new Set(order).size === order.length, 'Kategorien doppelt angegeben')
    .optional(),
});
export type ShoppingStoreInput = z.input<typeof shoppingStoreInputSchema>;

export type ShoppingStoreDto = {
  id: string;
  name: string;
  categoryOrder: ShoppingCategory[];
};

export type ShoppingArticleDto = {
  name: string;
  category: ShoppingCategory;
  useCount: number;
};

export const shoppingItemInputSchema = z.object({
  listId: z.uuid('Bitte eine Einkaufsliste wählen'),
  name: z.string().trim().min(1, 'Bitte einen Artikel angeben').max(120),
  quantity: z.string().trim().max(40).nullish(),
  category: categoryEnum.optional(),
});
export type ShoppingItemInput = z.input<typeof shoppingItemInputSchema>;

export const shoppingItemUpdateSchema = z.object({
  quantity: z.string().trim().max(40).nullish(),
  done: z.boolean().optional(),
  /** Kategorie ändern, z. B. für einen selbst eingetragenen Artikel; gilt auch künftig */
  category: categoryEnum.optional(),
});
export type ShoppingItemUpdate = z.input<typeof shoppingItemUpdateSchema>;

export type ShoppingItemDto = {
  id: string;
  listId: string;
  name: string;
  quantity: string | null;
  category: ShoppingCategory;
  done: boolean;
  doneAt: string | null;
};
