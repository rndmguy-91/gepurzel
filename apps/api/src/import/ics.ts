import { createHash } from 'node:crypto';
import ICAL from 'ical.js';
import {
  ICS_MAX_ENTRIES,
  shiftDay,
  zonedDateTime,
  zonedDay,
  zonedMinute,
  type IcsProblem,
} from '@gepurzel/shared';

/**
 * ICS-Dateien (iCalendar, RFC 5545) deterministisch einlesen – ohne KI.
 * - Zeitzonen: VTIMEZONE der Datei, sonst bekannte IANA-Zonen (TZID), sonst APP_TIMEZONE.
 * - Ganztägige Einträge (DATE) bleiben reine Kalendertage.
 * - Wiederholungen (RRULE/RDATE/EXDATE, geänderte Vorkommen per RECURRENCE-ID) werden im
 *   Zeitraum aufgelöst; jedes Vorkommen bekommt eine eigene, stabile Identität.
 */

export type IcsEntry = {
  /** Externe Identität: UID, bei Wiederholungen „UID#RECURRENCE-ID“ */
  key: string;
  title: string;
  description: string | null;
  location: string | null;
  /** Erste Kategorie (CATEGORIES), sonst der Titel */
  category: string;
  allDay: boolean;
  /** Lokaler Tag, Uhrzeit (null = ganztägig) */
  date: string;
  startMinute: number | null;
  /** Beginn und Ende als Zeitpunkte (ganztägig: Tagesbeginn bis Beginn des Folgetags) */
  start: Date;
  end: Date;
};

export type IcsParseResult = {
  calendarName: string | null;
  entries: IcsEntry[];
  problems: IcsProblem[];
};

type Time = ICAL.Time;

const pad = (n: number) => String(n).padStart(2, '0');
const wallDay = (t: Time) => `${t.year}-${pad(t.month)}-${pad(t.day)}`;

function isIanaZone(tzid: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tzid });
    return true;
  } catch {
    return false;
  }
}

/** Zeitpunkt einer ICAL-Zeit: Zone der Datei, sonst IANA-Name, sonst lokale Wanduhrzeit */
function toInstant(t: Time, timeZone: string): Date {
  if (t.isDate) return zonedDateTime(wallDay(t), 0, timeZone);
  const minute = t.hour * 60 + t.minute;
  if (t.zone === ICAL.Timezone.utcTimezone) {
    return new Date(Date.UTC(t.year, t.month - 1, t.day, t.hour, t.minute, t.second));
  }
  const tzid = (t as Time & { timezone?: string }).timezone ?? t.zone?.tzid;
  if (tzid && tzid !== 'floating' && ICAL.TimezoneService.has(tzid)) {
    return new Date(t.toUnixTime() * 1000);
  }
  if (tzid && tzid !== 'floating' && isIanaZone(tzid))
    return zonedDateTime(wallDay(t), minute, tzid);
  return zonedDateTime(wallDay(t), minute, timeZone);
}

const clean = (v: unknown) => {
  const text = typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '';
  return text || null;
};

function firstCategory(component: ICAL.Component): string | null {
  const values = component.getFirstProperty('categories')?.getValues() ?? [];
  return clean(values[0]);
}

function build(
  key: string,
  item: ICAL.Event,
  startTime: Time,
  endTime: Time | null,
  timeZone: string,
): IcsEntry {
  const title = clean(item.summary) ?? 'Ohne Titel';
  const allDay = startTime.isDate;
  const start = toInstant(startTime, timeZone);
  let end: Date;
  if (endTime && endTime.compare(startTime) > 0) end = toInstant(endTime, timeZone);
  else if (allDay) end = zonedDateTime(shiftDay(wallDay(startTime), 1), 0, timeZone);
  else end = start;
  return {
    key,
    title,
    description: clean(item.description),
    location: clean(item.location),
    category: firstCategory(item.component) ?? title,
    allDay,
    date: allDay ? wallDay(startTime) : zonedDay(start, timeZone),
    startMinute: allDay ? null : zonedMinute(start, timeZone),
    start,
    end,
  };
}

/**
 * Liest eine ICS-Datei und liefert alle Einträge im Zeitraum [from, to] (lokale Tage).
 * Wirft bei Dateien, die gar nicht lesbar sind; einzelne fehlerhafte Einträge landen in
 * `problems`.
 */
export function parseIcs(
  content: string,
  { timeZone, from, to }: { timeZone: string; from: string; to: string },
): IcsParseResult {
  let root: ICAL.Component;
  try {
    root = new ICAL.Component(ICAL.parse(content) as unknown[]);
  } catch (error) {
    throw new Error(`Die Datei ist keine gültige ICS-Datei (${(error as Error).message})`, {
      cause: error,
    });
  }
  if (root.name !== 'vcalendar') throw new Error('Die Datei enthält keinen Kalender (VCALENDAR)');

  for (const vtz of root.getAllSubcomponents('vtimezone')) {
    try {
      ICAL.TimezoneService.register(vtz);
    } catch {
      // unbrauchbare Zeitzone: Zeiten fallen dann auf den IANA-Namen bzw. APP_TIMEZONE zurück
    }
  }

  const problems: IcsProblem[] = [];
  for (const kind of ['vtodo', 'vjournal', 'vfreebusy'] as const) {
    const count = root.getAllSubcomponents(kind).length;
    if (count) {
      problems.push({
        title: `${count} × ${kind.toUpperCase()}`,
        message: 'Nur Kalendereinträge (VEVENT) werden unterstützt',
      });
    }
  }

  // Nach UID gruppieren: Hauptereignis und geänderte Vorkommen (RECURRENCE-ID)
  const groups = new Map<string, { master?: ICAL.Component; exceptions: ICAL.Component[] }>();
  for (const vevent of root.getAllSubcomponents('vevent')) {
    const summary = clean(vevent.getFirstPropertyValue('summary')) ?? 'Ohne Titel';
    if (!vevent.getFirstProperty('dtstart')) {
      problems.push({ title: summary, message: 'Kein Beginn (DTSTART) angegeben' });
      continue;
    }
    // Ohne UID: stabile Ersatz-Kennung aus Titel und Beginn
    const uid =
      clean(vevent.getFirstPropertyValue('uid')) ??
      `ohne-uid:${createHash('sha1')
        .update(`${summary}|${vevent.getFirstProperty('dtstart')?.toICALString()}`)
        .digest('hex')
        .slice(0, 16)}`;
    const group = groups.get(uid) ?? { exceptions: [] };
    if (vevent.hasProperty('recurrence-id')) group.exceptions.push(vevent);
    else group.master = vevent;
    groups.set(uid, group);
  }

  const entries: IcsEntry[] = [];
  const inRange = (day: string) => day >= from && day <= to;
  const full = () => entries.length >= ICS_MAX_ENTRIES;

  for (const [uid, group] of groups) {
    if (full()) break;
    try {
      if (!group.master) {
        // Nur geänderte Vorkommen ohne Hauptereignis: jedes für sich
        for (const ex of group.exceptions) {
          const event = new ICAL.Event(ex);
          if (String(ex.getFirstPropertyValue('status') ?? '').toUpperCase() === 'CANCELLED')
            continue;
          const entry = build(
            `${uid}#${event.recurrenceId?.toString() ?? ''}`,
            event,
            event.startDate,
            event.endDate,
            timeZone,
          );
          if (inRange(entry.date)) entries.push(entry);
        }
        continue;
      }
      const event = new ICAL.Event(group.master, { strictExceptions: false });
      for (const ex of group.exceptions) event.relateException(ex);

      if (!event.isRecurring()) {
        if (
          String(group.master.getFirstPropertyValue('status') ?? '').toUpperCase() === 'CANCELLED'
        ) {
          continue;
        }
        const entry = build(uid, event, event.startDate, event.endDate, timeZone);
        if (inRange(entry.date)) entries.push(entry);
        continue;
      }

      const iterator = event.iterator();
      for (let next = iterator.next(); next && !full(); next = iterator.next()) {
        if (wallDay(next) > shiftDay(to, 1)) break;
        const details = event.getOccurrenceDetails(next);
        const status = String(details.item.component.getFirstPropertyValue('status') ?? '');
        if (status.toUpperCase() === 'CANCELLED') continue;
        const entry = build(
          `${uid}#${details.recurrenceId.toString()}`,
          details.item,
          details.startDate,
          details.endDate,
          timeZone,
        );
        if (inRange(entry.date)) entries.push(entry);
      }
    } catch (error) {
      problems.push({
        title: clean(group.master?.getFirstPropertyValue('summary')) ?? uid,
        message: `Nicht lesbar: ${(error as Error).message}`,
      });
    }
  }

  if (full()) {
    problems.push({
      title: 'Sehr viele Einträge',
      message: `Nur die ersten ${ICS_MAX_ENTRIES} Einträge werden berücksichtigt`,
    });
  }

  entries.sort((a, b) => a.start.getTime() - b.start.getTime() || a.title.localeCompare(b.title));
  return { calendarName: clean(root.getFirstPropertyValue('x-wr-calname')), entries, problems };
}
