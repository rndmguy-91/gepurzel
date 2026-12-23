import { useSyncExternalStore } from 'react';
import { weekStart, type DraftDay, type MealDraft, type MealEntryDto } from '@gepurzel/shared';
import { uuid } from '../lib/uuid';

/**
 * Wochenplanentwurf auf diesem Gerät. Er übersteht ein Neuladen, gehört aber nur hierher: Auf
 * den Server kommt er erst mit der Übernahme. Je Haushalt höchstens einer.
 */
const KEY = 'gepurzel.mealDraft';
let household = '';
let cache: { key: string; raw: string | null; draft: MealDraft | null } | undefined;
const listeners = new Set<() => void>();

const storageKey = () => `${KEY}.${household}`;

/** Setzt den Haushalt, dessen Entwurf gilt. App ruft es vor dem Anzeigen der Seiten auf. */
export function setDraftHousehold(id: string): void {
  household = id;
}

export function isDraft(value: unknown): value is MealDraft {
  const draft = value as Partial<MealDraft> | null;
  return (
    typeof draft?.id === 'string' &&
    typeof draft.from === 'string' &&
    typeof draft.to === 'string' &&
    Array.isArray(draft.days) &&
    Array.isArray(draft.skipped) &&
    Array.isArray(draft.included)
  );
}

export function getDraft(): MealDraft | null {
  const key = storageKey();
  const raw = localStorage.getItem(key);
  if (cache?.key === key && cache.raw === raw) return cache.draft;
  let draft: MealDraft | null = null;
  try {
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    if (isDraft(parsed)) draft = parsed;
  } catch {
    // unlesbar: wie kein Entwurf
  }
  cache = { key, raw, draft };
  return draft;
}

export function setDraft(draft: MealDraft | null): void {
  if (draft) localStorage.setItem(storageKey(), JSON.stringify(draft));
  else localStorage.removeItem(storageKey());
  listeners.forEach((run) => run());
}

/** Ändert den Entwurf nur, wenn es noch derselbe ist (nach Antworten der KI) */
export function updateDraft(id: string, change: (draft: MealDraft) => MealDraft): void {
  const draft = getDraft();
  if (draft?.id === id) setDraft(change(draft));
}

/** Einen Tag setzen; alle anderen bleiben dieselben Objekte */
export const putDay = (days: DraftDay[], day: DraftDay): DraftDay[] =>
  [...days.filter((d) => d.date !== day.date), day].sort((a, b) => a.date.localeCompare(b.date));

/** Der Entwurf gehört in die Woche, in der er beginnt; dort steht er vollständig */
export const inWeek = (draft: MealDraft | null, monday: string): draft is MealDraft =>
  draft !== null && weekStart(draft.from) === monday;

/** Gerichte in den Entwurf derselben Woche aufnehmen */
export const addToDraft = (
  draft: MealDraft,
  more: Pick<MealDraft, 'from' | 'to' | 'days'>,
): MealDraft => ({
  ...draft,
  from: more.from < draft.from ? more.from : draft.from,
  to: more.to > draft.to ? more.to : draft.to,
  days: more.days.filter((d) => d.meal).reduce(putDay, draft.days),
});

const CONFIRM_REPLACE =
  'Du hast noch einen offenen Entwurf für eine andere Woche. Durch diesen ersetzen?';

/**
 * Setzt neue Gerichte als Entwurf: In derselben Woche kommen sie zum offenen Entwurf dazu, einen
 * Entwurf für eine andere Woche ersetzt er erst nach Rückfrage (`confirmed`: schon gefragt).
 * `false` = abgelehnt.
 */
export function openDraft(draft: Omit<MealDraft, 'id'>, confirmed = false): boolean {
  const current = getDraft();
  if (inWeek(current, weekStart(draft.from))) {
    // Derselbe Vorschlag noch einmal: nichts überschreiben, was inzwischen geändert wurde
    if (draft.source && current.source === draft.source) return true;
    setDraft({
      ...addToDraft(current, draft),
      wishes: draft.wishes || current.wishes,
      source: draft.source,
    });
    return true;
  }
  if (!confirmed && !mayReplaceDraft(weekStart(draft.from))) return false;
  setDraft({
    ...draft,
    days: draft.days.filter((d) => d.meal),
    id: uuid(),
  });
  return true;
}

/** Fragt nach, wenn dafür ein Entwurf einer anderen Woche weichen müsste */
export function mayReplaceDraft(monday: string): boolean {
  const current = getDraft();
  return !current || inWeek(current, monday) || window.confirm(CONFIRM_REPLACE);
}

/**
 * Nimmt die schon übernommenen Gerichte des Zeitraums in den Entwurf auf. So zeigt er immer die
 * ganze Woche, und die Übernahme weiß, was davon ersetzt oder entfernt wurde.
 */
export function withSaved(draft: MealDraft, saved: MealEntryDto[]): MealDraft {
  const filled = new Set(draft.days.map((d) => d.date));
  const union = (pick: (e: MealEntryDto) => string[], own: string[]) => [
    ...new Set([...own, ...saved.flatMap(pick)]),
  ];
  return {
    ...draft,
    base: saved.map((e) => ({ id: e.id, title: e.recipe.title })),
    shoppingListId: saved.find((e) => e.shoppingListId)?.shoppingListId ?? draft.shoppingListId,
    skipped: union((e) => e.skipped, draft.skipped),
    included: union((e) => e.included, draft.included),
    days: saved
      .filter((e) => !filled.has(e.date))
      .map((e) => ({
        date: e.date,
        servings: e.servings,
        meal: { recipeId: e.recipeId, imageId: e.imageId, recipe: e.recipe },
        entryId: e.id,
        outdated: e.outdated,
      }))
      .reduce(putDay, draft.days),
  };
}

/** Unterscheidet sich der Entwurf noch vom übernommenen Plan, aus dem er entstanden ist? */
export function isChanged(draft: MealDraft, saved: MealEntryDto[]): boolean {
  const original = withSaved({ ...draft, days: [], skipped: [], included: [] }, saved);
  const key = (d: MealDraft) =>
    JSON.stringify([
      d.days.map((x) => [x.date, x.servings, x.entryId ?? null]),
      d.shoppingListId,
      [...d.skipped].sort(),
      [...d.included].sort(),
    ]);
  return key(draft) !== key(original) || Boolean(draft.moveShopping);
}

export const useDraft = () =>
  useSyncExternalStore((run) => {
    listeners.add(run);
    window.addEventListener('storage', run);
    return () => {
      listeners.delete(run);
      window.removeEventListener('storage', run);
    };
  }, getDraft);
