import type { CalendarEventDto } from '@gepurzel/shared';
import { addDays, startOfDay, toIsoDate } from '../lib/dates';
import type { CalendarEvent } from './layout';

/** Wandelt Termine aus der API in das Format der Kalenderansichten. */
export function toCalendarEvents(events: CalendarEventDto[] | undefined): CalendarEvent[] {
  return (events ?? []).map((e) => ({
    id: e.id,
    title: e.title,
    start: new Date(e.startsAt),
    end: new Date(e.endsAt),
    participantIds: e.participantIds,
    allDay: e.allDay,
  }));
}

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

export const isShared = (event: CalendarEvent) => event.participantIds.length > 1;
