import { z } from 'zod';
import { recipeContentSchema, recipeDietIds, servingsSchema, type RecipeContent } from './recipes';
import { shiftDay } from './time-zone';

const day = z.iso.date('Bitte ein gültiges Datum angeben');

/* ---------- Kalenderwochen (Montag bis Sonntag), reine Datumsrechnung ---------- */

const utc = (value: string) => new Date(`${value}T00:00:00Z`);
/** 1 = Montag … 7 = Sonntag */
export const isoWeekday = (value: string): number => utc(value).getUTCDay() || 7;
/** Montag der Woche, in der der Tag liegt */
export const weekStart = (value: string): string => shiftDay(value, 1 - isoWeekday(value));
export const weekDays = (monday: string): string[] =>
  Array.from({ length: 7 }, (_, i) => shiftDay(monday, i));
/** Kalenderwoche nach ISO 8601 */
export function isoWeek(value: string): number {
  const thursday = shiftDay(weekStart(value), 3);
  const first = utc(`${thursday.slice(0, 4)}-01-01`).getTime();
  return Math.floor((utc(thursday).getTime() - first) / (7 * 86_400_000)) + 1;
}
export const weekdayNames = [
  'Montag',
  'Dienstag',
  'Mittwoch',
  'Donnerstag',
  'Freitag',
  'Samstag',
  'Sonntag',
] as const;
export const weekdayName = (value: string): string => weekdayNames[isoWeekday(value) - 1]!;

/* ---------- Dauerhafte Vorgaben des Haushalts ---------- */

const lines = z.array(z.string().trim().min(1).max(200)).max(40);

export const mealSettingsSchema = z.object({
  /** Tage Montag bis Sonntag; servings null = nicht eingeplant */
  days: z
    .array(
      z.object({
        servings: servingsSchema.nullable(),
        /** Wunsch nur für diesen Wochentag, z. B. „schnell und einfach“ */
        note: z.string().trim().max(200).default(''),
      }),
    )
    .length(7),
  /** Verbindlich: Unverträglichkeiten und Verbote. Gelten auch gegen Wünsche der Woche. */
  restrictions: lines,
  /** Vorlieben: dürfen für eine Woche überschrieben werden */
  preferences: lines,
  kcalPerServing: z.number().int().min(100).max(3000).nullable(),
  maxMeatDishes: z.number().int().min(0).max(7).nullable(),
  minutes: z.number().int().min(5).max(480).nullable(),
  /** Freitext für die KI */
  instructions: z.string().trim().max(2000),
  /** Standard-Einkaufsliste für Wochenpläne; null = erste Liste */
  shoppingListId: z.uuid().nullable(),
  /** Üblicherweise vorrätig, kommt nicht auf die Einkaufsliste */
  pantry: lines,
});
export type MealSettings = z.infer<typeof mealSettingsSchema>;

/** Neutrale Vorgaben für einen Haushalt, der noch nichts eingestellt hat */
export const defaultMealSettings: MealSettings = {
  days: weekdayNames.map((_, i) => ({ servings: i < 5 ? 2 : null, note: '' })),
  restrictions: [],
  preferences: [],
  kcalPerServing: null,
  maxMeatDishes: null,
  minutes: 30,
  instructions: '',
  shoppingListId: null,
  pantry: [
    'Salz',
    'Pfeffer',
    'Wasser',
    'Öl',
    'Olivenöl',
    'Rapsöl',
    'Sonnenblumenöl',
    'Paprikapulver',
    'Muskatnuss',
    'Zucker',
  ],
};

/* ---------- Entwurf ---------- */

/** Gericht im Entwurf. `recipeId` gesetzt = Rezept aus der Bibliothek, sonst noch nicht gespeichert */
export const draftMealSchema = z.object({
  recipeId: z.uuid().nullable(),
  imageId: z.uuid().nullable().default(null),
  recipe: recipeContentSchema,
});
export type DraftMeal = z.infer<typeof draftMealSchema>;

export type DraftDay = {
  date: string;
  servings: number;
  /** null = noch kein Gericht (entfernt oder nicht erzeugt) */
  meal: DraftMeal | null;
  /** Gericht eines übernommenen Plans, das gerade bearbeitet wird und sonst unverändert ist */
  entryId?: string;
  /** Das Rezept in der Bibliothek ist neuer als das geplante */
  outdated?: boolean;
};

/**
 * Wochenplanentwurf. Liegt nur auf dem Gerät, der Server speichert davon nichts. Die `id` macht
 * die Übernahme wiederholbar: Derselbe Entwurf wird nie zweimal gespeichert.
 */
export type MealDraft = {
  id: string;
  from: string;
  to: string;
  shoppingListId: string | null;
  wishes: string;
  days: DraftDay[];
  /** Bei der Kontrolle abgewählte Zutaten */
  skipped: string[];
  /** Vorräte, die trotzdem gekauft werden sollen */
  included: string[];
  /** Schon übernommene Gerichte des Zeitraums; fehlt = noch nicht mit dem Plan abgeglichen */
  base?: { id: string; title: string }[];
  /** Einkaufsliste bewusst gewechselt: gilt dann auch für unveränderte Gerichte */
  moveShopping?: boolean;
  /** Kennung des Vorschlags aus dem Chat, aus dem er entstand */
  source?: string;
};

const plannedDays = z
  .array(z.object({ date: day, servings: servingsSchema }))
  .min(1, 'Bitte mindestens einen Tag wählen')
  .max(14)
  .refine((d) => new Set(d.map((x) => x.date)).size === d.length, 'Ein Tag ist doppelt angegeben');

export const mealPlanGenerateSchema = z
  .object({
    from: day,
    to: day,
    days: plannedDays,
    /** Wünsche nur für diese Woche */
    wishes: z.string().trim().max(1000).default(''),
    /** Was in dieser Woche schon feststeht: nicht wiederholen, bei der Fleisch-Obergrenze mitzählen */
    others: z
      .array(
        z.object({
          title: z.string().trim().min(1).max(160),
          diet: z.enum(recipeDietIds).nullable(),
        }),
      )
      .max(14)
      .default([]),
  })
  .refine(({ from, to }) => from <= to && shiftDay(from, 13) >= to, {
    message: 'Der Zeitraum darf höchstens 14 Tage lang sein',
  })
  .refine(({ from, to, days }) => days.every((d) => d.date >= from && d.date <= to), {
    message: 'Ein Tag liegt außerhalb des Zeitraums',
  });
export type MealPlanGenerateInput = z.input<typeof mealPlanGenerateSchema>;
export type MealPlanGenerateResult = { days: DraftDay[] };

/** Ein einzelnes Gericht ersetzen oder anpassen; der Rest des Plans dient nur als Kontext */
export const mealReplaceSchema = z.object({
  date: day,
  servings: servingsSchema,
  /** replace: anderes Gericht · adapt: dieses Gericht verändern */
  mode: z.enum(['replace', 'adapt']),
  instruction: z.string().trim().max(1000).default(''),
  current: recipeContentSchema.nullable(),
  /** Titel der übrigen Gerichte */
  others: z.array(z.string().trim().min(1).max(160)).max(14).default([]),
  wishes: z.string().trim().max(1000).default(''),
});
export type MealReplaceInput = z.input<typeof mealReplaceSchema>;

/* ---------- Gespeicherter Wochenplan ---------- */

const adoptDaySchema = z
  .object({
    date: day,
    servings: servingsSchema,
    /** Schon übernommenes Gericht aus `base`: behält Rezeptstand und Einkauf */
    entryId: z.uuid().nullable().default(null),
    /** sonst ein Rezept der Bibliothek … */
    recipeId: z.uuid().nullable().default(null),
    /** … oder ein neues, das dabei gespeichert wird */
    recipe: recipeContentSchema.nullable().default(null),
  })
  .refine(
    (v) => v.entryId !== null || v.recipeId !== null || v.recipe !== null,
    'Für einen Tag fehlt das Gericht',
  );

export const mealPlanAdoptSchema = z
  .object({
    draftId: z.uuid(),
    /** null = nichts auf die Einkaufsliste */
    shoppingListId: z.uuid().nullable(),
    days: z
      .array(adoptDaySchema)
      .max(14)
      .refine((d) => new Set(d.map((x) => x.date)).size === d.length, 'Ein Tag ist doppelt belegt'),
    /** Gerichte, die bearbeitet wurden. Was davon in `days` fehlt, wird aus dem Plan genommen. */
    base: z.array(z.uuid()).max(14).default([]),
    /** Auch für unveränderte Gerichte gilt jetzt `shoppingListId` */
    moveShopping: z.boolean().default(false),
    skipped: z.array(z.string().max(200)).max(200).default([]),
    included: z.array(z.string().max(200)).max(200).default([]),
    /** Andere schon geplante Gerichte an diesen Tagen ersetzen */
    replace: z.boolean().default(false),
  })
  .refine((v) => v.days.length > 0 || v.base.length > 0, {
    message: 'Der Entwurf enthält noch kein Gericht',
  });
export type MealPlanAdoptInput = z.input<typeof mealPlanAdoptSchema>;

export type MealEntryDto = {
  id: string;
  date: string;
  servings: number;
  /** null = nicht in der Bibliothek (nur geplant oder dort gelöscht); `recipe` ist immer vollständig */
  recipeId: string | null;
  /** Stand des Rezepts zum Zeitpunkt der Planung */
  recipe: RecipeContent;
  imageId: string | null;
  /** Das Rezept in der Bibliothek wurde seitdem geändert */
  outdated: boolean;
  /** Einkaufsliste, auf der der Bedarf steht */
  shoppingListId: string | null;
  /** Entscheidungen beim Einkauf aus der Übernahme */
  skipped: string[];
  included: string[];
};

export type MealPlanAdoptResult = {
  entries: MealEntryDto[];
  shoppingListId: string | null;
  /** Anzahl Zutaten, die auf die Liste kamen */
  shoppingCount: number;
};

/* ---------- Anzeige ---------- */

/** Ab dieser Stunde zeigt die Startseite das heutige Gericht */
export const MEAL_VISIBLE_FROM_HOUR = 17;

/** Gericht für „Heute gibt es“: heutiger Tag, ab 17 Uhr bis Mitternacht (Zeit des Geräts) */
export function mealForTonight<T extends { date: string }>(
  entries: readonly T[],
  now: Date,
): T | undefined {
  if (now.getHours() < MEAL_VISIBLE_FROM_HOUR) return undefined;
  const pad = (n: number) => String(n).padStart(2, '0');
  const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  return entries.find((e) => e.date === today);
}

/** Zwei Tage tauschen bzw. ein Gericht auf einen freien Tag legen. Portionen wandern mit. */
export function moveDraftMeal(days: readonly DraftDay[], from: string, to: string): DraftDay[] {
  const source = days.find((d) => d.date === from);
  if (!source || from === to) return [...days];
  const target = days.find((d) => d.date === to);
  return [
    ...days.filter((d) => d.date !== from && d.date !== to),
    { ...source, date: to },
    ...(target ? [{ ...target, date: from }] : []),
  ].sort((a, b) => a.date.localeCompare(b.date));
}

/** Verstößt eine Zutat gegen ein verbindliches Verbot? „Soja vermeiden“ trifft „Sojasoße“. */
export function violatedRestriction(
  recipe: Pick<RecipeContent, 'ingredients'>,
  restrictions: readonly string[],
): { restriction: string; ingredient: string } | undefined {
  const fillers =
    /^(kein|keine|keinen|ohne|nicht|vermeiden|bitte|allergie|gegen|unverträglichkeit|nie|und|oder|auf|wegen|verzichten)$/i;
  for (const restriction of restrictions) {
    const terms = restriction
      .split(/[\s,;:()/]+/)
      .filter((w) => w.length >= 4 && !fillers.test(w))
      .map((w) => w.toLowerCase());
    // Nur kurze, eindeutige Angaben sind automatisch prüfbar
    if (terms.length === 0 || terms.length > 2) continue;
    for (const { name } of recipe.ingredients) {
      const text = name.toLowerCase();
      const hit = terms.find((t) => text.includes(t));
      if (hit && !new RegExp(`${hit.replace(/[^\p{L}]/gu, '')}\\w*-?frei`, 'u').test(text)) {
        return { restriction, ingredient: name };
      }
    }
  }
  return undefined;
}
