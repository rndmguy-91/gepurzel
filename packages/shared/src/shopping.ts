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

/** Vorschläge beim Tippen: Wortanfang vor Treffern mitten im Wort, höchstens `limit`. */
export function searchCatalog(text: string, limit = 8): CatalogEntry[] {
  const query = normalize(text);
  if (!query) return [];
  const starts: CatalogEntry[] = [];
  const contains: CatalogEntry[] = [];
  for (const entry of shoppingCatalog) {
    const n = normalize(entry.name);
    if (n.startsWith(query)) starts.push(entry);
    else if (n.includes(query)) contains.push(entry);
  }
  return [...starts, ...contains].slice(0, limit);
}

export const shoppingItemInputSchema = z.object({
  name: z.string().trim().min(1, 'Bitte einen Artikel angeben').max(120),
  quantity: z.string().trim().max(40).nullish(),
  category: z.enum(shoppingCategoryIds as [ShoppingCategory, ...ShoppingCategory[]]).optional(),
});
export type ShoppingItemInput = z.input<typeof shoppingItemInputSchema>;

export const shoppingItemUpdateSchema = z.object({
  quantity: z.string().trim().max(40).nullish(),
  done: z.boolean().optional(),
});
export type ShoppingItemUpdate = z.input<typeof shoppingItemUpdateSchema>;

export type ShoppingItemDto = {
  id: string;
  name: string;
  quantity: string | null;
  category: ShoppingCategory;
  done: boolean;
  doneAt: string | null;
};
