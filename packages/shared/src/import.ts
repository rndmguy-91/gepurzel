import { z } from 'zod';
import { todoColors, type TodoColor } from './basics';
import { reminderListSchema } from './reminders';

/**
 * Datenimport, zunächst ICS-Kalenderdateien (Müllabfuhr, Feiertage, Geburtstage, Vereine …).
 * Ablauf: Datei wählen → Einstellungen → Vorschau (schreibt nichts) → bestätigen (schreibt).
 * Beide Schritte schicken Datei und Einstellungen; die Verarbeitung ist deterministisch.
 */

/** Größte ICS-Datei */
export const ICS_MAX_BYTES = 2 * 1024 * 1024;
/** So weit in die Zukunft werden Wiederholungen aufgelöst */
export const ICS_HORIZON_DAYS = 2 * 366;
/** Höchstzahl Einträge (nach Auflösen der Wiederholungen) je Datei */
export const ICS_MAX_ENTRIES = 3000;

/** Einstellungen je Kategorie (z. B. „Biotonne“): mitnehmen, Farbe, eigener Erinnerungstext */
export const icsCategoryConfigSchema = z.object({
  key: z.string().max(300),
  include: z.boolean().default(true),
  color: z.enum(todoColors).nullish(),
  /** z. B. „Biotonne rausstellen“ statt „Abholung Biotonne“ */
  reminderText: z.string().trim().max(200).nullish(),
});
export type IcsCategoryConfig = z.input<typeof icsCategoryConfigSchema>;

export const icsImportSchema = z.object({
  content: z
    .string()
    .min(1, 'Die Datei ist leer')
    .max(ICS_MAX_BYTES, 'Die Datei ist zu groß (höchstens 2 MB)')
    .refine((c) => /BEGIN:VCALENDAR/i.test(c), 'Das ist keine ICS-Kalenderdatei'),
  fileName: z.string().trim().max(200).nullish(),
  /** Name der Quelle, z. B. „Müllabfuhr 2027“ */
  sourceName: z.string().trim().min(1, 'Bitte einen Namen angeben').max(100),
  /**
   * Daraus werden Termine (`event`), Aufgaben fällig am Tag (`task`) oder beides: Aufgaben mit
   * Termin im Kalender, abhakbar (`both`)
   */
  target: z.enum(['event', 'task', 'both']).default('event'),
  /** Alle Einträge ganztägig anlegen */
  allDay: z.boolean().default(false),
  /** Auch Einträge, die schon vorbei sind */
  includePast: z.boolean().default(false),
  /** Erinnerungen für jeden importierten Eintrag (dieselben Regeln wie im Dialog) */
  reminders: reminderListSchema.default([]),
  categories: z.array(icsCategoryConfigSchema).max(200).default([]),
  /** Einzelne Einträge auslassen (Schlüssel aus der Vorschau) */
  excludeKeys: z.array(z.string().max(600)).max(ICS_MAX_ENTRIES).default([]),
  /** Geänderte Einträge aktualisieren (Titel, Zeit, Ort, Notiz; nie Erledigt o. Ä.) */
  updateChanged: z.boolean().default(true),
});
export type IcsImportInput = z.input<typeof icsImportSchema>;

export type IcsEntryStatus = 'new' | 'unchanged' | 'changed' | 'past' | 'excluded';

export type IcsPreviewEntry = {
  /** Externe Identität: UID, bei Wiederholungen mit dem Tag des Vorkommens */
  key: string;
  title: string;
  category: string;
  /** Lokaler Tag und Uhrzeit (null = ganztägig) */
  date: string;
  startMinute: number | null;
  durationMinutes: number | null;
  status: IcsEntryStatus;
  color: TodoColor | null;
  /** Berechnete Erinnerungszeitpunkte */
  reminders: { fireDate: string; fireMinute: number | null; text: string }[];
};

export type IcsPreviewCategory = {
  key: string;
  count: number;
  /** Vorschlag anhand des Namens (Restmüll → Schwarz …), null = keine Farbe */
  suggestedColor: TodoColor | null;
};

export type IcsProblem = { title: string; message: string };

export type IcsPreview = {
  calendarName: string | null;
  counts: Record<IcsEntryStatus, number> & { invalid: number };
  categories: IcsPreviewCategory[];
  /** Einträge nach Datum (höchstens 500 für die Anzeige) */
  entries: IcsPreviewEntry[];
  truncated: boolean;
  /** Nicht unterstützte oder fehlerhafte Einträge */
  problems: IcsProblem[];
};

export type IcsImportResult = {
  sourceId: string;
  created: number;
  updated: number;
  unchanged: number;
  skipped: number;
};

export type ImportSourceDto = {
  id: string;
  name: string;
  kind: string;
  fileName: string | null;
  lastImportedAt: string;
  events: number;
  todos: number;
};

/** Kategorien, die die Vorschlags-Farben kennen – allgemein, nicht auf eine Stadt zugeschnitten */
const COLOR_HINTS: [RegExp, TodoColor][] = [
  [/rest\s*m(ü|ue)ll|restabfall|graue? tonne|schwarze? tonne/i, 'black'],
  [/bio|kompost|braune? tonne|gr(ü|ue)nschnitt/i, 'brown'],
  [/papier|pappe|karton|blaue? tonne|ppk/i, 'blue'],
  [/gelbe?r? (sack|tonne)|wertstoff|verpackung|leichtverpack|lvp/i, 'yellow'],
  [/glas/i, 'green'],
  [/sperr|schadstoff|problemm(ü|ue)ll|sondermüll/i, 'red'],
];

export function suggestColor(category: string): TodoColor | null {
  return COLOR_HINTS.find(([re]) => re.test(category))?.[1] ?? null;
}
