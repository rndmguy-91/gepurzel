import { addDays, startOfDay, toIsoDate } from '../lib/dates';
import type { CalendarEvent } from './layout';

/** Ordnet Termine den Tagen zu, an denen sie stattfinden (mehrtägige an jedem Tag). */
export function eventsByDay(events: CalendarEvent[]): Map<string, CalendarEvent[]> {
  const map = new Map<string, CalendarEvent[]>();
  for (const event of events) {
    // Ende ist exklusiv: ein Termin bis 00:00 gehört nicht mehr zum nächsten Tag
    const lastMoment = new Date(Math.max(event.start.getTime(), event.end.getTime() - 1));
    for (let day = startOfDay(event.start); day <= lastMoment; day = addDays(day, 1)) {
      const key = toIsoDate(day);
      map.set(key, [...(map.get(key) ?? []), event]);
    }
  }
  for (const list of map.values()) {
    list.sort(
      (a, b) => Number(b.allDay) - Number(a.allDay) || a.start.getTime() - b.start.getTime(),
    );
  }
  return map;
}

/** Gemeinsamer Eintrag (mehrere Personen oder eine Aufgabe für alle) */
export const isShared = (event: CalendarEvent) =>
  event.personIds.length > 1 || (event.type === 'task' && event.personIds.length === 0);

/** CSS-Klassen eines Eintrags: Termin/Aufgabe, gemeinsam, erledigt */
export function entryClass(base: string, event: CalendarEvent): string {
  return [
    base,
    isShared(event) ? 'shared' : '',
    event.type === 'task' ? 'task' : '',
    event.done ? 'done' : '',
  ]
    .filter(Boolean)
    .join(' ');
}
