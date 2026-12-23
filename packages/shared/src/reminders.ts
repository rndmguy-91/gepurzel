import { z } from 'zod';
import { shiftDay, zonedDateTime, zonedDay, zonedMinute } from './time-zone';
import { MINUTES_PER_DAY, todoColors, type TodoColor } from './basics';
import { localIsoDate } from './agenda';

/**
 * Erinnerungen – ein eigenes Konzept neben Terminen und Aufgaben.
 *
 * Eine Erinnerung gehört zu einem Termin, zu einer Aufgabe (bei mehreren Terminen zu genau
 * einem davon, sonst zu ihrer Fälligkeit) oder steht für sich. Ihre Regel ist
 * - RELATIVE: x Minuten vor Beginn (nur mit Uhrzeit) oder x Tage vor dem Tag, optional zu einer
 *   festen Uhrzeit. Wird der Termin verschoben, wandert sie mit.
 * - ABSOLUTE: fester Tag, optional mit Uhrzeit. Bleibt, wie sie ist.
 * Ohne Uhrzeit gilt eine Erinnerung für den ganzen Tag (ab 0 Uhr).
 *
 * „Zur Kenntnis genommen“ ist ein eigener Zustand: Er erledigt weder Termin noch Aufgabe.
 */

const isoDate = z.iso.date({ message: 'Ungültiges Datum' });
const minuteOfDay = z
  .number()
  .int()
  .min(0, 'Ungültige Uhrzeit')
  .max(MINUTES_PER_DAY - 1, 'Ungültige Uhrzeit');

export const reminderKinds = ['RELATIVE', 'ABSOLUTE'] as const;
export type ReminderKind = (typeof reminderKinds)[number];

/** Längster Vorlauf: vier Wochen in Minuten bzw. ein Jahr in Tagen */
export const MAX_REMINDER_OFFSET_MINUTES = 4 * 7 * MINUTES_PER_DAY;
export const MAX_REMINDER_OFFSET_DAYS = 365;
/** Höchstzahl Erinnerungen je Termin bzw. Aufgabe */
export const MAX_REMINDERS = 10;

/** Die Regel einer Erinnerung, ohne Bezug */
export type ReminderRule = {
  kind: ReminderKind;
  offsetMinutes: number | null;
  offsetDays: number | null;
  date: string | null;
  atMinute: number | null;
};

const ruleFields = {
  kind: z.enum(reminderKinds),
  offsetMinutes: z.number().int().min(0).max(MAX_REMINDER_OFFSET_MINUTES).nullish(),
  offsetDays: z.number().int().min(0).max(MAX_REMINDER_OFFSET_DAYS).nullish(),
  date: isoDate.nullish(),
  atMinute: minuteOfDay.nullish(),
  /** Eigener Text, z. B. „Biotonne rausstellen“ statt „Abholung Biotonne“ */
  text: z.string().trim().max(200).nullish(),
  color: z.enum(todoColors).nullish(),
};

/** Für wen eine eigenständige Erinnerung ist; leer = alle im Haushalt */
const personIds = z.array(z.uuid()).max(20).optional();

type RuleLike = {
  kind: ReminderKind;
  offsetMinutes?: number | null;
  offsetDays?: number | null;
  date?: string | null;
  atMinute?: number | null;
};

/** Genau eine Angabe je Art: relativ (Minuten oder Tage) oder absolut (Tag) */
function checkRule(rule: RuleLike, ctx: z.RefinementCtx) {
  if (rule.kind === 'RELATIVE') {
    const both = rule.offsetMinutes != null && rule.offsetDays != null;
    const none = rule.offsetMinutes == null && rule.offsetDays == null;
    if (both || none) {
      ctx.addIssue({
        code: 'custom',
        message: 'Bitte einen Vorlauf wählen',
        path: ['offsetMinutes'],
      });
    }
    if (rule.offsetMinutes != null && rule.atMinute != null) {
      ctx.addIssue({
        code: 'custom',
        message: 'Eine Uhrzeit gibt es nur bei Erinnerungen in Tagen',
        path: ['atMinute'],
      });
    }
  } else if (!rule.date) {
    ctx.addIssue({ code: 'custom', message: 'Bitte ein Datum wählen', path: ['date'] });
  }
}

/**
 * Erinnerung beim Anlegen oder Bearbeiten eines Termins bzw. einer Aufgabe. Die Liste ersetzt
 * alle bisherigen; mit `id` bleibt eine bestehende Erinnerung samt „zur Kenntnis genommen“.
 * `slotIndex`: bei Aufgaben der Termin (Position in `slots`), auf den sie sich bezieht.
 */
export const reminderInputSchema = z
  .object({
    id: z.uuid().optional(),
    ...ruleFields,
    slotIndex: z.number().int().min(0).max(49).nullish(),
  })
  .superRefine(checkRule);
export type ReminderInput = z.input<typeof reminderInputSchema>;

/** Alle Erinnerungen eines Eintrags zusammen (je Termin höchstens MAX_REMINDERS) */
const MAX_REMINDERS_TOTAL = 200;

export const reminderListSchema = z
  .array(reminderInputSchema)
  .max(MAX_REMINDERS_TOTAL, `Höchstens ${MAX_REMINDERS_TOTAL} Erinnerungen`);

/**
 * Eigenständige Erinnerung (Bereich „Erinnerungen“) oder eine einzelne Erinnerung an einem
 * Termin bzw. einer Aufgabe. Ohne Bezug braucht sie einen Text und ein festes Datum.
 */
export const reminderCreateSchema = z
  .object({
    ...ruleFields,
    eventId: z.uuid().nullish(),
    todoId: z.uuid().nullish(),
    personIds,
  })
  .superRefine((r, ctx) => {
    checkRule(r, ctx);
    if (r.eventId && r.todoId) {
      ctx.addIssue({ code: 'custom', message: 'Entweder Termin oder Aufgabe', path: ['todoId'] });
    }
    if (!r.eventId && !r.todoId) {
      if (!r.text) {
        ctx.addIssue({ code: 'custom', message: 'Bitte einen Text angeben', path: ['text'] });
      }
      if (r.kind !== 'ABSOLUTE') {
        ctx.addIssue({ code: 'custom', message: 'Bitte ein Datum wählen', path: ['date'] });
      }
    }
  });
export type ReminderCreate = z.input<typeof reminderCreateSchema>;

/** Regel und Text einer bestehenden Erinnerung ändern (Bezug bleibt) */
export const reminderUpdateSchema = z.object({ ...ruleFields, personIds }).superRefine(checkRule);
export type ReminderUpdate = z.input<typeof reminderUpdateSchema>;

export const reminderAcknowledgeSchema = z.object({ acknowledged: z.boolean() });

/** Worauf sich eine Erinnerung bezieht, für Anzeige und Sprung dorthin */
export type ReminderAnchor = {
  type: 'event' | 'task' | 'none';
  id: string | null;
  title: string;
  color: TodoColor | null;
  /** Beginn und Ende (ISO); bei Fälligkeit ohne Uhrzeit der Tagesbeginn, sonst null */
  start: string | null;
  end: string | null;
  allDay: boolean;
  /** Aufgabe erledigt */
  done: boolean;
};

export type ReminderDto = ReminderRule & {
  id: string;
  text: string | null;
  color: TodoColor | null;
  eventId: string | null;
  todoId: string | null;
  slotId: string | null;
  /** Nur eigenständige Erinnerungen: für wen (leer = alle) */
  personIds: string[];
  /** Berechneter Zeitpunkt: Tag, Uhrzeit (null = ganzer Tag) und Zeitpunkt (ISO) */
  fireDate: string;
  fireMinute: number | null;
  fireAt: string;
  acknowledgedAt: string | null;
  acknowledgedById: string | null;
  source: 'MANUAL' | 'AI' | 'EXTERNAL';
  anchor: ReminderAnchor;
};

/** Bezugszeitpunkt einer relativen Erinnerung: Tag und Uhrzeit (null = ganztägig) */
export type ReminderAnchorTime = { day: string; startMinute: number | null };

export type ReminderFire = { fireDate: string; fireMinute: number | null; fireAt: Date };

/**
 * Zeitpunkt einer Erinnerung. Relative Erinnerungen brauchen einen Bezug; ohne ihn (z. B. die
 * Fälligkeit wurde entfernt) gibt es keinen Zeitpunkt (null).
 * Minuten-Vorlauf vor einem ganztägigen Bezug zählt als ganze Tage (aufgerundet).
 */
export function reminderFire(
  rule: RuleLike,
  anchor: ReminderAnchorTime | null,
  timeZone: string,
): ReminderFire | null {
  const at = (day: string, minute: number | null): ReminderFire => ({
    fireDate: day,
    fireMinute: minute,
    fireAt: zonedDateTime(day, minute ?? 0, timeZone),
  });

  if (rule.kind === 'ABSOLUTE') return rule.date ? at(rule.date, rule.atMinute ?? null) : null;
  if (!anchor) return null;

  if (rule.offsetMinutes != null) {
    if (anchor.startMinute === null) {
      return at(shiftDay(anchor.day, -Math.ceil(rule.offsetMinutes / MINUTES_PER_DAY)), null);
    }
    // Echte Zeitspanne vor dem Beginn, auch über eine Zeitumstellung hinweg
    const start = zonedDateTime(anchor.day, anchor.startMinute, timeZone);
    const fireAt = new Date(start.getTime() - rule.offsetMinutes * 60_000);
    return {
      fireDate: zonedDay(fireAt, timeZone),
      fireMinute: zonedMinute(fireAt, timeZone),
      fireAt,
    };
  }
  return at(shiftDay(anchor.day, -(rule.offsetDays ?? 0)), rule.atMinute ?? null);
}

/** Voreinstellungen wie in üblichen Kalendern. `timedOnly`: nur bei Bezug mit Uhrzeit. */
export type ReminderPreset = {
  key: string;
  label: string;
  timedOnly: boolean;
  rule: Pick<ReminderRule, 'offsetMinutes' | 'offsetDays'>;
};

export const REMINDER_PRESETS: ReminderPreset[] = [
  {
    key: 'at',
    label: 'Bei Beginn',
    timedOnly: true,
    rule: { offsetMinutes: 0, offsetDays: null },
  },
  {
    key: '5m',
    label: '5 Min. vorher',
    timedOnly: true,
    rule: { offsetMinutes: 5, offsetDays: null },
  },
  {
    key: '15m',
    label: '15 Min. vorher',
    timedOnly: true,
    rule: { offsetMinutes: 15, offsetDays: null },
  },
  {
    key: '30m',
    label: '30 Min. vorher',
    timedOnly: true,
    rule: { offsetMinutes: 30, offsetDays: null },
  },
  {
    key: '1h',
    label: '1 Std. vorher',
    timedOnly: true,
    rule: { offsetMinutes: 60, offsetDays: null },
  },
  {
    key: '2h',
    label: '2 Std. vorher',
    timedOnly: true,
    rule: { offsetMinutes: 120, offsetDays: null },
  },
  {
    key: '0d',
    label: 'Am selben Tag',
    timedOnly: false,
    rule: { offsetMinutes: null, offsetDays: 0 },
  },
  {
    key: '1d',
    label: '1 Tag vorher',
    timedOnly: false,
    rule: { offsetMinutes: null, offsetDays: 1 },
  },
  {
    key: '2d',
    label: '2 Tage vorher',
    timedOnly: false,
    rule: { offsetMinutes: null, offsetDays: 2 },
  },
  {
    key: '1w',
    label: '1 Woche vorher',
    timedOnly: false,
    rule: { offsetMinutes: null, offsetDays: 7 },
  },
];

/** Passende Voreinstellung einer Regel (null = benutzerdefiniert) */
export function reminderPreset(rule: RuleLike): ReminderPreset | null {
  if (rule.kind !== 'RELATIVE') return null;
  return (
    REMINDER_PRESETS.find(
      (p) =>
        (p.rule.offsetMinutes ?? null) === (rule.offsetMinutes ?? null) &&
        (p.rule.offsetDays ?? null) === (rule.offsetDays ?? null),
    ) ?? null
  );
}

const pad = (n: number) => String(n).padStart(2, '0');
const time = (minute: number) => `${pad(Math.floor(minute / 60))}:${pad(minute % 60)}`;

/** Kurze Beschreibung der Regel, z. B. „1 Tag vorher, 18:00“ oder „Am 24.12.2026“ */
export function reminderRuleLabel(rule: RuleLike): string {
  const clock = rule.atMinute != null ? `, ${time(rule.atMinute)}` : '';
  if (rule.kind === 'ABSOLUTE') {
    const [y, m, d] = (rule.date ?? '').split('-');
    return `Am ${d}.${m}.${y}${clock}`;
  }
  const preset = reminderPreset(rule);
  if (preset) return preset.label + clock;
  if (rule.offsetMinutes != null) {
    const m = rule.offsetMinutes;
    return m % 60 === 0 ? `${m / 60} Std. vorher` : `${m} Min. vorher`;
  }
  const days = rule.offsetDays ?? 0;
  return (days % 7 === 0 ? `${days / 7} Wochen vorher` : `${days} Tage vorher`) + clock;
}

/** Angezeigter Text: eigener Text, sonst Titel des Bezugs */
export const reminderTitle = (r: Pick<ReminderDto, 'text' | 'anchor'>) => r.text || r.anchor.title;

/** Farbe: eigene, sonst die des Bezugs */
export const reminderColor = (r: Pick<ReminderDto, 'color' | 'anchor'>) =>
  r.color ?? r.anchor.color;

/**
 * Erinnerungen für die Startseite: fällig und noch aktuell. Antippen oder Abhaken lässt sie
 * stehen; sie gehen von selbst, wenn ihr Anlass vorbei ist:
 * - Termin: nach seinem Ende (ganztägig: um Mitternacht)
 * - Aufgabe: offen bleibt sie stehen, bis sie erledigt ist; erledigt (abgehakt angezeigt) bis
 *   ihr Termin bzw. Tag vorbei ist
 * - eigenständig: bis zum Ende ihres Tages
 */
export function activeReminders(reminders: ReminderDto[], now: Date): ReminderDto[] {
  const nowMs = now.getTime();
  const today = localIsoDate(now);
  const seen = new Set<string>();
  return reminders
    .filter((r) => {
      if (seen.has(r.id)) return false;
      seen.add(r.id);
      if (new Date(r.fireAt).getTime() > nowMs) return false;
      const endMs = r.anchor.end ? new Date(r.anchor.end).getTime() : null;
      if (r.anchor.type === 'event') return endMs === null || endMs > nowMs;
      if (r.anchor.type === 'task' && !r.anchor.done) return true;
      return endMs !== null ? endMs > nowMs : r.fireDate >= today;
    })
    .sort((a, b) => a.fireAt.localeCompare(b.fireAt));
}
