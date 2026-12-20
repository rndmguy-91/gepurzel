import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { layoutDay, minutesIntoDay, type CalendarEvent } from './layout';

export type CalendarColumn = { id: string; name: string };

const HOURS = Array.from({ length: 24 }, (_, hour) => hour);
const time = new Intl.DateTimeFormat('de-DE', { hour: '2-digit', minute: '2-digit' });

function isSameDay(a: Date, b: Date): boolean {
  return a.toDateString() === b.toDateString();
}

/** Aktuelle Uhrzeit, jede Minute neu. */
function useNow(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

/**
 * Tagesansicht von 0 bis 24 Uhr mit einer Spalte pro Person.
 * Gemeinsame Termine liegen als ein Block über den Spalten aller Beteiligten.
 * Die Höhen kommen aus den Tokens --calendar-hour-height und --calendar-gutter.
 */
export function DayView({
  day,
  columns,
  events,
}: {
  day: Date;
  columns: CalendarColumn[];
  events: CalendarEvent[];
}) {
  const now = useNow();
  const isToday = isSameDay(day, now);
  const positioned = layoutDay(
    events,
    columns.map((c) => c.id),
    day,
  );
  const gridRef = useRef<HTMLDivElement>(null);

  // Beim Öffnen zur aktuellen Uhrzeit (heute) bzw. auf 7 Uhr (andere Tage) scrollen
  useEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;
    const hourHeight = grid.getBoundingClientRect().height / 24;
    const targetHour = isToday ? Math.max(0, new Date().getHours() - 1) : 7;
    const top = grid.getBoundingClientRect().top + window.scrollY + targetHour * hourHeight;
    window.scrollTo({ top: top - window.innerHeight / 4 });
  }, [day, isToday]);

  const gridStyle = { '--calendar-columns': columns.length } as CSSProperties;

  return (
    <div className="day-view" style={gridStyle}>
      <div className="day-view-header" role="row">
        <span className="day-view-gutter" />
        {columns.map((column) => (
          <span key={column.id} className="day-view-person" role="columnheader">
            {column.name}
          </span>
        ))}
      </div>

      <div className="day-view-grid" ref={gridRef}>
        {HOURS.map((hour) => (
          <div key={hour} className="day-view-hour">
            <span className="day-view-hour-label">
              {hour === 0 ? '' : `${String(hour).padStart(2, '0')}:00`}
            </span>
          </div>
        ))}

        <div className="day-view-columns">
          {columns.map((column) => (
            <div key={column.id} className="day-view-column" />
          ))}
        </div>

        <div className="day-view-events">
          {positioned.map(({ event, startMinute, endMinute, firstColumn, lastColumn, shared }) => (
            <article
              key={event.id}
              className={shared ? 'calendar-event shared' : 'calendar-event'}
              style={
                {
                  '--event-start': startMinute,
                  '--event-duration': endMinute - startMinute,
                  gridColumn: `${firstColumn + 1} / ${lastColumn + 2}`,
                } as CSSProperties
              }
            >
              <strong>{event.title}</strong>
              <span>
                {time.format(event.start)} – {time.format(event.end)}
              </span>
            </article>
          ))}
        </div>

        {isToday && (
          <div
            className="day-view-now"
            style={{ '--now-minute': minutesIntoDay(now, day) } as CSSProperties}
            aria-label={`Jetzt, ${time.format(now)}`}
          />
        )}
      </div>
    </div>
  );
}
