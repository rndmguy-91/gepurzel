/**
 * Mengen im Einkauf: Einheiten, Mengenprofile je Art von Artikel und das Lesen und Schreiben
 * von Mengenangaben. Gespeichert wird weiterhin Text („500 g“, „2 Packungen“, „etwas mehr“).
 */

type UnitDefinition = {
  /** Schreibweise in der gespeicherten Menge, Einzahl und Mehrzahl */
  one: string;
  many: string;
  /** Abkürzung für die Kachel; ohne steht dort das ganze Wort */
  short?: string;
  /** Weitere Schreibweisen, die beim Tippen erkannt werden */
  aliases: string[];
  /** Übliche Mengen, wenn das Profil keine eigenen nennt */
  amounts: number[];
};

export const quantityUnits = {
  piece: {
    one: 'Stück',
    many: 'Stück',
    short: 'Stk.',
    aliases: ['stk', 'st', 'stücke', 'stueck'],
    amounts: [1, 2, 3, 4, 5, 6],
  },
  g: {
    one: 'g',
    many: 'g',
    aliases: ['gr', 'gramm'],
    amounts: [100, 200, 250, 500, 750, 1000],
  },
  kg: {
    one: 'kg',
    many: 'kg',
    aliases: ['kilo', 'kilogramm'],
    amounts: [0.5, 1, 1.5, 2, 2.5, 5],
  },
  ml: {
    one: 'ml',
    many: 'ml',
    aliases: ['milliliter'],
    amounts: [100, 200, 250, 500, 1000],
  },
  l: {
    one: 'l',
    many: 'l',
    aliases: ['liter', 'ltr'],
    amounts: [0.5, 1, 1.5, 2, 3, 6],
  },
  pack: {
    one: 'Packung',
    many: 'Packungen',
    short: 'Pack.',
    aliases: ['pck', 'pkg', 'pack', 'päckchen'],
    amounts: [1, 2, 3, 4, 5, 6],
  },
  bottle: {
    one: 'Flasche',
    many: 'Flaschen',
    short: 'Fl.',
    aliases: ['fl'],
    amounts: [1, 2, 3, 4, 6, 12],
  },
  can: {
    one: 'Dose',
    many: 'Dosen',
    aliases: [],
    amounts: [1, 2, 3, 4, 6],
  },
  jar: {
    one: 'Glas',
    many: 'Gläser',
    aliases: ['glaeser'],
    amounts: [1, 2, 3, 4],
  },
  bunch: {
    one: 'Bund',
    many: 'Bund',
    aliases: ['bünde'],
    amounts: [1, 2, 3],
  },
  bag: {
    one: 'Beutel',
    many: 'Beutel',
    short: 'Btl.',
    aliases: [],
    amounts: [1, 2, 3, 4],
  },
  crate: {
    one: 'Kiste',
    many: 'Kisten',
    aliases: ['kasten', 'kästen'],
    amounts: [1, 2, 3, 4],
  },
  cup: {
    one: 'Becher',
    many: 'Becher',
    short: 'Bech.',
    aliases: [],
    amounts: [1, 2, 3, 4, 6],
  },
  net: {
    one: 'Netz',
    many: 'Netze',
    aliases: [],
    amounts: [1, 2, 3],
  },
  roll: {
    one: 'Rolle',
    many: 'Rollen',
    aliases: [],
    amounts: [1, 2, 4, 8, 10],
  },
  /* Küchenmaße, vor allem in Rezepten */
  tbsp: {
    one: 'EL',
    many: 'EL',
    aliases: ['esslöffel'],
    amounts: [1, 2, 3, 4],
  },
  tsp: {
    one: 'TL',
    many: 'TL',
    aliases: ['teelöffel'],
    amounts: [1, 2, 3],
  },
  pinch: {
    one: 'Prise',
    many: 'Prisen',
    aliases: [],
    amounts: [1, 2],
  },
  clove: {
    one: 'Zehe',
    many: 'Zehen',
    aliases: [],
    amounts: [1, 2, 3, 4],
  },
  slice: {
    one: 'Scheibe',
    many: 'Scheiben',
    aliases: [],
    amounts: [2, 4, 6, 8],
  },
  sprig: {
    one: 'Zweig',
    many: 'Zweige',
    aliases: [],
    amounts: [1, 2, 3],
  },
  stalk: {
    one: 'Stange',
    many: 'Stangen',
    aliases: [],
    amounts: [1, 2, 3],
  },
  handful: {
    one: 'Handvoll',
    many: 'Handvoll',
    aliases: [],
    amounts: [1, 2],
  },
  none: {
    one: '',
    many: '',
    aliases: ['x'],
    amounts: [1, 2, 3, 4, 5, 6],
  },
} as const satisfies Record<string, UnitDefinition>;

export type QuantityUnit = keyof typeof quantityUnits;
export const unitIds = Object.keys(quantityUnits) as [QuantityUnit, ...QuantityUnit[]];
const unit = (id: QuantityUnit): UnitDefinition => quantityUnits[id];

type ProfileDefinition = {
  /** Wahrscheinlichste Einheiten zuerst; für die erste gelten die Mengenvorschläge */
  units: QuantityUnit[];
  /** Vorschläge in der ersten Einheit */
  amounts: number[];
};

const p = (units: QuantityUnit[], amounts?: number[]): ProfileDefinition => ({
  units,
  amounts: amounts ?? unit(units[0]!).amounts,
});

/** Mengenprofile: welche Einheiten und Zahlen zu einer Art von Artikel passen. */
export const quantityProfiles = {
  /** Obst und Gemüse, das man abzählt */
  piece: p(['piece', 'kg', 'g', 'net', 'pack']),
  /** Großes Gemüse und Köpfe: selten mehr als ein paar */
  single: p(['piece', 'kg', 'pack', 'g'], [1, 2, 3, 4]),
  kilo: p(['kg', 'g', 'net', 'piece', 'pack']),
  /** Beeren, Pilze, loses Gemüse */
  fresh: p(['g', 'pack', 'kg', 'piece'], [100, 200, 250, 500, 750]),
  herb: p(['bunch', 'pack', 'piece', 'g']),
  eggs: p(['piece', 'pack'], [1, 2, 4, 6, 10, 12]),
  milk: p(['l', 'ml', 'pack', 'bottle', 'crate']),
  cream: p(['ml', 'cup', 'pack', 'l'], [100, 200, 250, 500]),
  cup: p(['cup', 'g', 'pack', 'jar']),
  butter: p(['pack', 'g', 'piece'], [1, 2, 3, 4]),
  cheese: p(['g', 'pack', 'piece', 'kg'], [100, 150, 200, 250, 400, 500]),
  meat: p(['g', 'kg', 'piece', 'pack'], [250, 400, 500, 750, 1000]),
  sausage: p(['pack', 'g', 'piece', 'jar'], [1, 2, 3, 4]),
  fish: p(['g', 'pack', 'piece', 'can', 'kg'], [150, 200, 250, 400, 500]),
  flour: p(['kg', 'g', 'pack'], [0.5, 1, 2, 3, 5]),
  dry: p(['g', 'pack', 'kg', 'bag'], [250, 500, 750, 1000]),
  nuts: p(['g', 'pack', 'bag', 'can'], [100, 200, 250, 500]),
  coffee: p(['g', 'pack', 'kg', 'can'], [250, 500, 1000]),
  pack: p(['pack', 'piece', 'g', 'bag'], [1, 2, 3, 4]),
  can: p(['can', 'jar', 'g', 'pack']),
  jar: p(['jar', 'g', 'can', 'pack']),
  spice: p(['pack', 'jar', 'g', 'bag'], [1, 2, 3]),
  sauce: p(['bottle', 'ml', 'jar', 'pack'], [1, 2, 3]),
  oil: p(['ml', 'bottle', 'l'], [250, 500, 750, 1000]),
  drink: p(['bottle', 'l', 'crate', 'can', 'pack', 'ml']),
  cans: p(['can', 'bottle', 'pack', 'ml']),
  beer: p(['bottle', 'crate', 'can', 'l'], [1, 2, 4, 6, 12]),
  wine: p(['bottle', 'l', 'ml', 'crate'], [1, 2, 3, 6]),
  meal: p(['piece', 'pack', 'g'], [1, 2, 3, 4]),
  frozen: p(['g', 'pack', 'bag', 'kg'], [300, 450, 750, 1000]),
  bag: p(['bag', 'pack', 'kg']),
  utensil: p(['piece', 'pack'], [1, 2, 3, 4]),
  supply: p(['pack', 'piece', 'bottle', 'roll', 'bag'], [1, 2, 3, 4]),
  /** Spülmittel, Reiniger */
  bottle: p(['bottle', 'piece', 'pack', 'ml', 'l'], [1, 2, 3, 4]),
  /** Artikel, die der Katalog nicht kennt */
  unknown: p(['piece', 'pack', 'g', 'kg', 'l']),
} satisfies Record<string, ProfileDefinition>;
export type QuantityProfile = keyof typeof quantityProfiles;

/** 1.5 → „1,5“ */
export const formatAmount = (amount: number): string =>
  String(Math.round(amount * 1000) / 1000).replace('.', ',');

/** „1,5“ oder „1.5“ → 1.5; alles andere (auch 0) → null */
export function parseAmount(text: string): number | null {
  const input = text.trim();
  if (!/^(\d{1,5}([.,]\d{1,3})?|[.,]\d{1,3})$/.test(input)) return null;
  const amount = Number(input.replace(',', '.'));
  return amount > 0 ? amount : null;
}

/** Menge als gespeicherter Text: 2 + Packung → „2 Packungen“ */
export function formatQuantity(amount: number, id: QuantityUnit): string {
  const { one, many } = unit(id);
  const word = amount === 1 ? one : many;
  return word ? `${formatAmount(amount)} ${word}` : formatAmount(amount);
}

/** Fertige Mengen zum Antippen, in der geläufigen Einheit: 0,5 kg → „500 g“, 1000 ml → „1 l“ */
export function quantitySuggestions(profile: QuantityProfile): string[] {
  const { units, amounts }: ProfileDefinition = quantityProfiles[profile];
  const id = units[0]!;
  return amounts.map((amount) => {
    if (id === 'kg' && amount < 1) return formatQuantity(amount * 1000, 'g');
    if (id === 'g' && amount >= 1000) return formatQuantity(amount / 1000, 'kg');
    if (id === 'ml' && amount >= 1000) return formatQuantity(amount / 1000, 'l');
    return formatQuantity(amount, id);
  });
}

/** Einheit zu einer bloßen Zahl: bei Kartoffeln ist „3“ kg, „800“ aber g */
function likelyUnit(amount: number, profile: QuantityProfile): QuantityUnit {
  const id: QuantityUnit = quantityProfiles[profile].units[0]!;
  if (id === 'kg' && amount >= 50) return 'g';
  if (id === 'g' && amount < 10) return 'kg';
  if (id === 'l' && amount >= 50) return 'ml';
  if (id === 'ml' && amount < 10) return 'l';
  return id;
}

/**
 * Eingabe im Feld „Andere“: Eine Zahl bekommt die passende Einheit, „500 g“ behält ihre eigene,
 * alles andere („etwas mehr“) bleibt, wie es ist. Leer → null.
 */
export function customQuantity(text: string, profile: QuantityProfile): string | null {
  const input = text.trim().replace(/\s+/g, ' ');
  if (!input) return null;
  const amount = parseAmount(input);
  if (amount !== null) return formatQuantity(amount, likelyUnit(amount, profile));
  const parsed = parseQuantity(input);
  return parsed ? formatQuantity(parsed.amount, parsed.unit) : input;
}

/* ---------- Mengen in getipptem Text erkennen ---------- */

/** Schreibweise (klein) → Einheit. Ältere Angaben wie „cl“ oder „Tüte“ behalten ihr Wort. */
const UNIT_WORDS = new Map<string, QuantityUnit>(
  unitIds.flatMap((id) =>
    [unit(id).one, unit(id).many, ...unit(id).aliases]
      .filter(Boolean)
      .map((word) => [word.toLowerCase(), id] as const),
  ),
);
const OTHER_WORDS = new Map([
  ['cl', 'cl'],
  ['tüte', 'Tüte'],
  ['tüten', 'Tüten'],
]);
const NUMBER = String.raw`(\d+(?:[.,]\d+)?)`;
const WORD = `(${[...UNIT_WORDS.keys(), ...OTHER_WORDS.keys()]
  .sort((a, b) => b.length - a.length)
  .join('|')})?`;
const LEADING = new RegExp(String.raw`^${NUMBER}\s*${WORD}\.?\s+(.+)$`, 'iu');
const TRAILING = new RegExp(String.raw`^(.+?)\s+${NUMBER}\s*${WORD}\.?$`, 'iu');
const ONLY = new RegExp(String.raw`^${NUMBER}\s*${WORD}\.?$`, 'iu');

function toQuantity(amountText: string, word: string | undefined): string {
  const key = (word ?? '').toLowerCase();
  const other = OTHER_WORDS.get(key);
  if (other) return `${amountText} ${other}`;
  const amount = Number(amountText.replace(',', '.'));
  return formatQuantity(amount, UNIT_WORDS.get(key) ?? 'none');
}

/** Zerlegt eine gespeicherte Menge; Freitext und unbekannte Einheiten → null. */
export function parseQuantity(text: string): { amount: number; unit: QuantityUnit } | null {
  const match = ONLY.exec(text.trim());
  if (!match) return null;
  const id = match[2] ? UNIT_WORDS.get(match[2].toLowerCase()) : 'none';
  return id ? { amount: Number(match[1]!.replace(',', '.')), unit: id } : null;
}

/** Kurzform für die Kachel: „2 Packungen“ → „2 Pack.“; Freitext bleibt unverändert. */
export function shortQuantity(text: string): string {
  const parsed = parseQuantity(text);
  if (!parsed) return text;
  const { short } = unit(parsed.unit);
  return short
    ? `${formatAmount(parsed.amount)} ${short}`
    : formatQuantity(parsed.amount, parsed.unit);
}

/**
 * Trennt Menge und Artikel in einer Eingabe wie „2 kg Kartoffeln“, „500g Hack“,
 * „3x Joghurt“ oder „Milch 2 l“. Ohne erkennbare Menge bleibt der Text unverändert.
 */
export function parseShoppingInput(text: string): { name: string; quantity: string | null } {
  const input = text.trim().replace(/\s+/g, ' ');
  const leading = LEADING.exec(input);
  if (leading) return { name: leading[3]!.trim(), quantity: toQuantity(leading[1]!, leading[2]) };
  const trailing = TRAILING.exec(input);
  if (trailing) {
    return { name: trailing[1]!.trim(), quantity: toQuantity(trailing[2]!, trailing[3]) };
  }
  return { name: input, quantity: null };
}
