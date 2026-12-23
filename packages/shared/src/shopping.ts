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
  /** Selbst gewähltes Icon; null = automatisch aus dem Katalog */
  icon: string | null;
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
  /** Icon des Artikels, siehe `searchIcons`; gilt auch künftig */
  icon: z.string().max(80).optional(),
});
export type ShoppingItemUpdate = z.input<typeof shoppingItemUpdateSchema>;

export type ShoppingItemDto = {
  id: string;
  listId: string;
  name: string;
  quantity: string | null;
  category: ShoppingCategory;
  /** Selbst gewähltes Icon oder das aus dem Katalog, z. B. `ingredients/carrot`; null = Ersatz-Icon oder Buchstabe */
  icon: string | null;
  done: boolean;
  doneAt: string | null;
};
