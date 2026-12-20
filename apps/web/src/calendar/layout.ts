/** Ein Termin, wie ihn die Tagesansicht braucht. Kommt später aus der API. */
export type CalendarEvent = {
  id: string;
  title: string;
  start: Date;
  end: Date;
  /** IDs der beteiligten Personen. Mehrere Personen = gemeinsamer Termin. */
  participantIds: string[];
  /** Ganztägig: steht über der Zeitachse statt darin */
  allDay?: boolean;
};

/** Position eines Termins im Raster: Minuten ab Tagesbeginn und Spaltenbereich. */
export type PositionedEvent = {
  event: CalendarEvent;
  startMinute: number;
  endMinute: number;
  firstColumn: number;
  lastColumn: number;
  shared: boolean;
};

const MINUTES_PER_DAY = 24 * 60;
/** Sehr kurze Termine bekommen trotzdem eine lesbare Mindesthöhe. */
export const MIN_EVENT_MINUTES = 20;

function startOfDay(day: Date): Date {
  return new Date(day.getFullYear(), day.getMonth(), day.getDate());
}

/** Minuten zwischen Tagesbeginn und dem Zeitpunkt, begrenzt auf 0–1440. */
export function minutesIntoDay(date: Date, day: Date): number {
  const minutes = (date.getTime() - startOfDay(day).getTime()) / 60_000;
  return Math.min(MINUTES_PER_DAY, Math.max(0, minutes));
}

/**
 * Ordnet Termine eines Tages den Personen-Spalten zu.
 * Ein Termin mit mehreren Personen erstreckt sich von der ersten bis zur letzten beteiligten Spalte.
 * Termine anderer Tage und ohne sichtbare Person werden ausgelassen.
 */
export function layoutDay(
  events: CalendarEvent[],
  columnIds: string[],
  day: Date,
): PositionedEvent[] {
  const dayStart = startOfDay(day).getTime();
  const dayEnd = dayStart + MINUTES_PER_DAY * 60_000;

  return events
    .filter(
      (event) => !event.allDay && event.start.getTime() < dayEnd && event.end.getTime() > dayStart,
    )
    .flatMap((event) => {
      const columns = event.participantIds
        .map((id) => columnIds.indexOf(id))
        .filter((index) => index >= 0);
      if (columns.length === 0) return [];

      const startMinute = minutesIntoDay(event.start, day);
      const endMinute = Math.min(
        MINUTES_PER_DAY,
        Math.max(minutesIntoDay(event.end, day), startMinute + MIN_EVENT_MINUTES),
      );
      return [
        {
          event,
          startMinute,
          endMinute,
          firstColumn: Math.min(...columns),
          lastColumn: Math.max(...columns),
          shared: columns.length > 1,
        },
      ];
    })
    .sort((a, b) => a.startMinute - b.startMinute);
}
