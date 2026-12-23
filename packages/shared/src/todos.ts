import { z } from 'zod';
import { reminderListSchema } from './reminders';

export { todoColors, todoColorLabels, MINUTES_PER_DAY, type TodoColor } from './basics';
import { todoColors, MINUTES_PER_DAY, type TodoColor } from './basics';

const isoDate = z.iso.date({ message: 'Ungültiges Datum' });
const minuteOfDay = z
  .number()
  .int()
  .min(0, 'Ungültige Uhrzeit')
  .max(MINUTES_PER_DAY - 1, 'Ungültige Uhrzeit');
const duration = z
  .number()
  .int()
  .min(1, 'Die Dauer muss mindestens eine Minute betragen')
  .max(MINUTES_PER_DAY, 'Die Dauer darf höchstens 24 Stunden betragen');

/**
 * Planung (z. B. beim Bearbeiten eines Termins im Dialog): Tag (lokaler Kalendertag),
 * optional Uhrzeit und Dauer. `plannedDate: null` = nicht eingeplant.
 * Unabhängig davon die Fälligkeit (`dueDate`): Eine Planung ändert nie die Fälligkeit.
 */
export type TaskSchedule = {
  plannedDate: string | null;
  startMinute: number | null;
  durationMinutes: number | null;
};

/**
 * Ein Termin einer Aufgabe. Eine Aufgabe hat keinen (nicht eingeplant), einen oder mehrere;
 * zu jedem erscheint sie im Kalender. Ohne Uhrzeit: ganztägig (Aufgabe des Tages).
 */
export type TaskSlot = {
  /** Kennung des Termins; bleibt beim Ändern erhalten (Erinnerungen hängen daran) */
  id?: string;
  plannedDate: string;
  startMinute: number | null;
  durationMinutes: number | null;
  /** Ort dieses Termins; weggelassen bleibt er beim Ändern, wie er ist */
  location?: string | null;
};

/** Höchstzahl Termine je Aufgabe */
export const MAX_SLOTS = 20;

const slotSchema = z
  .object({
    /** Bestehender Termin: bleibt erhalten, statt neu angelegt zu werden */
    id: z.uuid().optional(),
    /** Tag, YYYY-MM-DD */
    plannedDate: isoDate,
    /** Startzeit in Minuten ab 0 Uhr (lokal) */
    startMinute: minuteOfDay.nullish(),
    durationMinutes: duration.nullish(),
    location: z.string().trim().max(300).nullish(),
  })
  .superRefine((value, ctx) => {
    const result = normalizeSchedule({
      plannedDate: value.plannedDate,
      startMinute: value.startMinute ?? null,
      durationMinutes: value.durationMinutes ?? null,
    });
    if (!result.ok) ctx.addIssue({ code: 'custom', message: result.error, path: ['startMinute'] });
  });

const todoFields = {
  title: z.string().trim().min(1, 'Bitte einen Titel angeben').max(200),
  notes: z.string().trim().max(2000).nullish(),
  /** Termine der Aufgabe; beim Ändern ersetzt die Liste alle bisherigen */
  slots: z.array(slotSchema).max(MAX_SLOTS, `Höchstens ${MAX_SLOTS} Termine`),
  /** Fälligkeit, YYYY-MM-DD, unabhängig von der Planung */
  dueDate: isoDate.nullish(),
  /** Leer = alle im Haushalt */
  assigneeIds: z.array(z.uuid()).max(20),
  kind: z.enum(['TASK', 'REMINDER']),
  color: z.enum(todoColors).nullish(),
  eventId: z.uuid().nullish(),
  /** Optional: gehört zu diesem Projekt */
  projectId: z.uuid().nullish(),
  /**
   * Erinnerungen; ersetzt beim Ändern alle bisherigen (mit `id` bleibt eine bestehende).
   * Weggelassen: Erinnerungen bleiben und wandern mit geänderten Terminen mit.
   */
  reminders: reminderListSchema.optional(),
};

/**
 * Bringt eine Planung in eine gültige Form und prüft sie. Gemeinsame Regel für API und App:
 * - ohne Tag keine Uhrzeit: Tag entfernen entfernt auch Uhrzeit und Dauer
 * - ohne Uhrzeit keine Dauer
 * - eine Uhrzeit ohne Tag ist ein Fehler
 * - der Zeitblock endet spätestens um 24 Uhr
 * Liefert die bereinigte Planung oder eine Fehlermeldung.
 */
export function normalizeSchedule(
  schedule: TaskSchedule,
  /** Was sich gerade ändert: nur ein gesetzter Tag ohne Uhrzeit ist sonst nicht erkennbar */
  changed: { plannedDate?: boolean } = {},
): { ok: true; value: TaskSchedule } | { ok: false; error: string } {
  const { plannedDate } = schedule;
  let { startMinute, durationMinutes } = schedule;
  if (plannedDate === null) {
    if (startMinute !== null && !changed.plannedDate) {
      return { ok: false, error: 'Eine Uhrzeit braucht ein Datum' };
    }
    return { ok: true, value: { plannedDate: null, startMinute: null, durationMinutes: null } };
  }
  if (startMinute === null) durationMinutes = null;
  if (startMinute !== null && durationMinutes !== null) {
    if (startMinute + durationMinutes > MINUTES_PER_DAY) {
      return { ok: false, error: 'Die Aufgabe muss bis Mitternacht enden' };
    }
  }
  startMinute = startMinute ?? null;
  return { ok: true, value: { plannedDate, startMinute, durationMinutes } };
}

/**
 * Termine bereinigen: je Termin die Regeln von `normalizeSchedule`, dann nach Tag und
 * Uhrzeit sortiert, doppelte entfernt. Gemeinsame Regel für API und App.
 */
export function normalizeSlots(
  slots: ReadonlyArray<{
    id?: string;
    plannedDate: string;
    startMinute?: number | null;
    durationMinutes?: number | null;
    location?: string | null;
  }>,
): { ok: true; value: TaskSlot[] } | { ok: false; error: string } {
  const result: TaskSlot[] = [];
  const seen = new Set<string>();
  for (const slot of slots) {
    const one = normalizeSchedule({
      plannedDate: slot.plannedDate,
      startMinute: slot.startMinute ?? null,
      durationMinutes: slot.durationMinutes ?? null,
    });
    if (!one.ok) return one;
    const value: TaskSlot = {
      ...(slot.id ? { id: slot.id } : {}),
      ...(one.value as TaskSlot),
      ...(slot.location !== undefined ? { location: slot.location || null } : {}),
    };
    const key = slotKey(value);
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(value);
  }
  result.sort(compareSlots);
  return { ok: true, value: result };
}

/** Gleiche Zeit am selben Ort = derselbe Termin (doppelte werden zusammengefasst) */
export const slotKey = (s: TaskSlot) =>
  `${s.plannedDate}|${s.startMinute}|${s.durationMinutes}|${s.location ?? ''}`;

/** Nach Tag, ganztägig zuerst, dann nach Uhrzeit */
export function compareSlots(a: TaskSlot, b: TaskSlot): number {
  return (
    a.plannedDate.localeCompare(b.plannedDate) || (a.startMinute ?? -1) - (b.startMinute ?? -1)
  );
}

/** Neue Aufgabe: nur der Titel ist Pflicht. */
export const todoInputSchema = z.object({
  ...todoFields,
  slots: todoFields.slots.default([]),
  assigneeIds: todoFields.assigneeIds.default([]),
  kind: todoFields.kind.default('TASK'),
});
export type TodoInput = z.input<typeof todoInputSchema>;

/**
 * Teiländerung: nur übergebene Felder ändern sich (keine Standardwerte!).
 * `slots` ersetzt alle Termine; `slots: []` nimmt die Aufgabe aus der Planung.
 * `done` hakt ab oder öffnet wieder (für alle Zuständigen gemeinsam).
 */
export const todoUpdateSchema = z
  .object(todoFields)
  .partial()
  .extend({ done: z.boolean().optional() });
export type TodoUpdate = z.input<typeof todoUpdateSchema>;

export type TodoDto = {
  id: string;
  title: string;
  notes: string | null;
  /** Termine, sortiert (leer = nicht eingeplant) */
  slots: TaskSlot[];
  /** Fälligkeit YYYY-MM-DD oder null */
  dueDate: string | null;
  /** Zuständige Personen, leer = alle */
  assigneeIds: string[];
  kind: 'TASK' | 'REMINDER';
  color: TodoColor | null;
  source: 'MANUAL' | 'AI' | 'EXTERNAL';
  eventId: string | null;
  projectId: string | null;
  done: boolean;
  doneAt: string | null;
  doneById: string | null;
  createdById: string | null;
  createdAt: string;
};

/** Vorschlag für den Tag. Kommt heute aus offenen To-dos, später von der KI. */
export type TodoSuggestion = { todo: TodoDto; reason: string };

/** Abfrage eingeplanter Aufgaben für den Kalender: Tage von–bis (beide einschließlich) */
export const todoRangeSchema = z.object({ from: isoDate, to: isoDate });
