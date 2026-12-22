/**
 * Gemeinsames Darstellungsmodell für Termine und eingeplante Aufgaben.
 *
 * Eingeplante Aufgaben sind keine eigenen Termine: Sie werden hier direkt aus dem
 * Aufgaben-Datensatz zu Kalendereinträgen. So gibt es nichts zu synchronisieren.
 *
 * Alle Zeiten sind lokal: Ein Planungstag ist ein lokaler Kalendertag, eine Startzeit
 * die lokale Wanduhrzeit. `new Date(y, m, d, 0, minute)` rechnet das in einen Zeitpunkt
 * um und berücksichtigt dabei Sommer- und Winterzeit.
 * Hinweis für eine spätere Planung auf dem Server (z. B. KI): dort die Zeitzone des
 * Haushalts verwenden, nicht die des Servers.
 */
import type { CalendarEventDto } from './calendar';
import type { TaskSlot, TodoDto } from './todos';
import type { TodoColor } from './basics';

/** Anzeige-Dauer einer Aufgabe mit Uhrzeit, aber ohne Dauer (belegt keinen Zeitraum) */
export const TASK_DISPLAY_MINUTES = 30;

export type AgendaEntry = {
  type: 'event' | 'task';
  id: string;
  /** eindeutig über beide Typen, z. B. für React-Keys */
  key: string;
  title: string;
  start: Date;
  end: Date;
  /** nur Termine: ganztägig */
  allDay: boolean;
  /** Termin: Beteiligte; Aufgabe: Zuständige (leer = alle) */
  personIds: string[];
  /** nur Aufgaben */
  done: boolean;
  /** nur Aufgaben: welcher ihrer Termine (Index in `slots`) */
  slot: number;
  /**
   * Belegt den Zeitraum für die Personen (Termin, Aufgabe mit Dauer).
   * Eine Aufgabe nur mit Uhrzeit steht im Tagesablauf, blockiert aber keinen Zeitraum.
   */
  occupies: boolean;
  /** Farbe, die Information trägt (z. B. importierte Müllabfuhr), sonst schwarz-weiß */
  color?: TodoColor | null;
};

/* ---------- Datum ---------- */

const pad = (n: number) => String(n).padStart(2, '0');

/** YYYY-MM-DD des lokalen Kalendertags */
export function localIsoDate(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Lokaler Zeitpunkt aus Kalendertag und Minuten ab 0 Uhr (DST-sicher) */
export function localDateTime(day: string, minute = 0): Date {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  return new Date(y, m - 1, d, 0, minute);
}

/** Kalendertag um n Tage verschoben, YYYY-MM-DD */
export function addIsoDays(day: string, days: number): string {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  return localIsoDate(new Date(y, m - 1, d + days));
}

/** „HH:MM“ aus Minuten ab 0 Uhr */
export function minuteToTime(minute: number): string {
  return `${pad(Math.floor(minute / 60))}:${pad(minute % 60)}`;
}

/** Minuten ab 0 Uhr aus „HH:MM“ (z. B. <input type="time">), sonst null */
export function timeToMinute(time: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(time);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  return hours * 60 + minutes;
}

/* ---------- Aufgaben ---------- */

export type TaskTiming =
  | { state: 'unplanned' }
  /** eingeplant für einen Tag, ohne Uhrzeit */
  | { state: 'day'; day: string }
  /** mit Uhrzeit: Eintrag im Kalender; `hasDuration` = belegt einen Zeitraum */
  | { state: 'timed'; day: string; start: Date; end: Date; hasDuration: boolean };

/** Zeitliche Lage eines Termins einer Aufgabe */
export function slotTiming(slot: TaskSlot | null | undefined): TaskTiming {
  if (!slot) return { state: 'unplanned' };
  if (slot.startMinute === null) return { state: 'day', day: slot.plannedDate };
  return {
    state: 'timed',
    day: slot.plannedDate,
    start: localDateTime(slot.plannedDate, slot.startMinute),
    end: localDateTime(
      slot.plannedDate,
      slot.startMinute + (slot.durationMinutes ?? TASK_DISPLAY_MINUTES),
    ),
    hasDuration: slot.durationMinutes !== null,
  };
}

/**
 * Der für heute maßgebliche Termin einer Aufgabe: der erste ab heute, sonst der letzte
 * vergangene (dann ist die Planung verpasst). Ohne Termine null.
 */
export function currentSlot(task: Pick<TodoDto, 'slots'>, today: string): TaskSlot | null {
  return task.slots.find((s) => s.plannedDate >= today) ?? task.slots.at(-1) ?? null;
}

/** Hat die Aufgabe einen Termin an diesem Tag? */
export const hasSlotOn = (task: Pick<TodoDto, 'slots'>, day: string) =>
  task.slots.some((s) => s.plannedDate === day);

export function eventToEntry(event: CalendarEventDto): AgendaEntry {
  return {
    type: 'event',
    id: event.id,
    key: `event:${event.id}`,
    title: event.title,
    start: new Date(event.startsAt),
    end: new Date(event.endsAt),
    allDay: event.allDay,
    personIds: event.participantIds,
    done: false,
    slot: 0,
    occupies: true,
    color: event.color,
  };
}

/** Kalendereintrag eines Termins einer Aufgabe, wenn er eine Uhrzeit hat */
export function slotToEntry(task: TodoDto, index: number): AgendaEntry | null {
  const timing = slotTiming(task.slots[index]);
  if (timing.state !== 'timed') return null;
  return {
    type: 'task',
    id: task.id,
    key: `task:${task.id}:${index}`,
    title: task.title,
    start: timing.start,
    end: timing.end,
    allDay: false,
    personIds: task.assigneeIds,
    done: task.done,
    slot: index,
    occupies: timing.hasDuration,
    color: task.color,
  };
}

/** Kalendereinträge aller Termine einer Aufgabe mit Uhrzeit */
export const taskToEntries = (task: TodoDto): AgendaEntry[] =>
  task.slots.flatMap((_, i) => slotToEntry(task, i) ?? []);

/** Termine und eingeplante Aufgaben als gemeinsame Einträge, chronologisch */
export function toAgendaEntries(
  events: CalendarEventDto[] | undefined,
  tasks: TodoDto[] | undefined,
): AgendaEntry[] {
  const entries = [...(events ?? []).map(eventToEntry), ...(tasks ?? []).flatMap(taskToEntries)];
  return entries.sort(compareEntries);
}

/** Ganztägiges zuerst, dann nach Beginn; bei gleicher Zeit Termine vor Aufgaben */
export function compareEntries(a: AgendaEntry, b: AgendaEntry): number {
  return (
    Number(b.allDay) - Number(a.allDay) ||
    a.start.getTime() - b.start.getTime() ||
    Number(a.type === 'task') - Number(b.type === 'task') ||
    a.title.localeCompare(b.title)
  );
}

/** Betrifft der Eintrag diese Person? (leere Zuständigkeit = alle) */
export function involves(entry: Pick<AgendaEntry, 'personIds'>, personId: string): boolean {
  return entry.personIds.length === 0 || entry.personIds.includes(personId);
}

/* ---------- Startseite ---------- */

/**
 * Warum eine Aufgabe unter „Heute noch zu erledigen“ steht, in absteigender Dringlichkeit:
 * - overdue: Fälligkeit überschritten
 * - missed: Planung liegt in der Vergangenheit (Fälligkeit nicht unbedingt überschritten)
 * - due-today: heute fällig
 * - planned-today: für heute eingeplant, ohne Uhrzeit
 * - done: heute erledigt (bleibt abgehakt sichtbar)
 */
export type TodayReason = 'overdue' | 'missed' | 'due-today' | 'planned-today' | 'done';

export type TimelineItem = {
  entry: AgendaEntry;
  /** nur bei Aufgaben */
  task?: TodoDto;
  /** läuft gerade */
  running: boolean;
  /** Aufgabe: Zeitraum ist vorbei, aber noch offen (bleibt sichtbar) */
  missed: boolean;
  /** Aufgabe: Fälligkeit überschritten */
  overdue: boolean;
};

export type TodayItem = { task: TodoDto; reason: TodayReason };

export type HomeAgenda = {
  /** Tagesablauf: Termine und Aufgaben mit Uhrzeit, chronologisch */
  timeline: TimelineItem[];
  /** Heute noch zu erledigen */
  today: TodayItem[];
  /** Zahl der übrigen offenen Aufgaben (für den Link zur Aufgabenliste) */
  moreOpen: number;
  /**
   * Eine kompakte Auswahl daraus für die Startseite: ungeplante Aufgaben, die mit naher
   * Fälligkeit zuerst, sonst die ältesten (höchstens MORE_PREVIEW)
   */
  more: TodoDto[];
};

/** So viele weitere offene Aufgaben zeigt die Startseite einzeln */
export const MORE_PREVIEW = 3;

const REASON_ORDER: TodayReason[] = ['overdue', 'missed', 'due-today', 'planned-today', 'done'];

/**
 * Verteilt Termine und Aufgaben auf die Bereiche der Startseite.
 * Jede Aufgabe erscheint höchstens einmal, in dieser Reihenfolge:
 * Erinnerungen › Tagesablauf › Heute noch zu erledigen › weitere offene Aufgaben.
 * Vergangene Termine verschwinden, offene Aufgaben nie: Sie werden weder automatisch
 * erledigt noch verschoben.
 */
export function homeAgenda({
  tasks,
  events,
  now,
  remindedTaskIds = new Set(),
}: {
  tasks: TodoDto[];
  events: CalendarEventDto[];
  now: Date;
  /**
   * Aufgaben, deren Erinnerung gerade oben in der Erinnerungsleiste steht: Sie erscheinen auf
   * der Startseite nicht noch einmal (siehe `activeReminders`).
   */
  remindedTaskIds?: ReadonlySet<string>;
}): HomeAgenda {
  const today = localIsoDate(now);
  const dayStart = localDateTime(today);
  const dayEnd = localDateTime(addIsoDays(today, 1));
  const nowMs = now.getTime();
  const placed = new Set<string>();

  // 1. Erinnerungsleiste: Aufgaben mit aktiver Erinnerung stehen schon dort. Aufgaben vom
  //    alten Typ „wichtige Erinnerung“ zeigt die Startseite nur über ihre Erinnerung.
  for (const t of tasks) {
    if (remindedTaskIds.has(t.id) || t.kind === 'REMINDER') placed.add(t.id);
  }

  // 2. Tagesablauf: heutige Termine mit Uhrzeit (nur laufende und kommende) und heutige
  //    Aufgaben mit Uhrzeit. Ganztägige Termine (z. B. Müllabfuhr) gehören nicht in den Ablauf;
  //    woran zu denken ist, zeigen die Erinnerungen oben.
  const timeline: TimelineItem[] = [];
  for (const event of events) {
    const entry = eventToEntry(event);
    if (entry.allDay) continue;
    if (entry.end <= dayStart || entry.start >= dayEnd) continue;
    if (entry.end.getTime() <= nowMs) continue;
    timeline.push({
      entry,
      running: entry.start.getTime() <= nowMs,
      missed: false,
      overdue: false,
    });
  }
  for (const task of tasks) {
    if (placed.has(task.id)) continue;
    // Je Aufgabe ein Eintrag: der erste heutige Termin mit Uhrzeit, der noch nicht vorbei ist,
    // sonst der letzte heutige (dann verpasst)
    const todays = task.slots
      .map((_, i) => slotToEntry(task, i))
      .filter((e): e is AgendaEntry => e !== null && localIsoDate(e.start) === today);
    const entry = todays.find((e) => e.end.getTime() > nowMs) ?? todays.at(-1);
    if (!entry) continue;
    placed.add(task.id);
    const started = entry.start.getTime() <= nowMs;
    const over = entry.end.getTime() <= nowMs;
    timeline.push({
      entry,
      task,
      running: !task.done && started && !over,
      missed: !task.done && over,
      overdue: !task.done && task.dueDate !== null && task.dueDate < today,
    });
  }
  timeline.sort((a, b) => compareEntries(a.entry, b.entry));

  // 3. Heute noch zu erledigen
  const todayItems: TodayItem[] = [];
  for (const task of tasks) {
    if (placed.has(task.id)) continue;
    const reason = todayReason(task, today);
    if (!reason) continue;
    placed.add(task.id);
    todayItems.push({ task, reason });
  }
  todayItems.sort(
    (a, b) =>
      REASON_ORDER.indexOf(a.reason) - REASON_ORDER.indexOf(b.reason) ||
      (a.task.dueDate ?? currentSlot(a.task, today)?.plannedDate ?? '').localeCompare(
        b.task.dueDate ?? currentSlot(b.task, today)?.plannedDate ?? '',
      ) ||
      a.task.createdAt.localeCompare(b.task.createdAt),
  );

  // 4. Alle übrigen offenen Aufgaben nur als Zahl
  const rest = tasks.filter((t) => !t.done && !placed.has(t.id));
  const more = rest
    .filter((t) => t.slots.length === 0 && t.kind === 'TASK')
    .sort(
      (a, b) =>
        (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999') ||
        a.createdAt.localeCompare(b.createdAt),
    )
    .slice(0, MORE_PREVIEW);

  return { timeline, today: todayItems, moreOpen: rest.length, more };
}

function todayReason(task: TodoDto, today: string): TodayReason | null {
  const { dueDate } = task;
  const plannedDate = currentSlot(task, today)?.plannedDate ?? null;
  if (task.done) {
    const doneToday = task.doneAt !== null && localIsoDate(new Date(task.doneAt)) === today;
    const relevant =
      task.slots.some((s) => s.plannedDate <= today) || (dueDate !== null && dueDate <= today);
    return doneToday && relevant ? 'done' : null;
  }
  if (dueDate !== null && dueDate < today) return 'overdue';
  if (plannedDate !== null && plannedDate < today) return 'missed';
  if (dueDate === today) return 'due-today';
  // Für heute eingeplant (mit Uhrzeit steht sie schon im Tagesablauf)
  if (plannedDate === today) return 'planned-today';
  return null;
}
