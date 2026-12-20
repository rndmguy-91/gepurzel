import { useEffect, useRef, type CSSProperties } from 'react';
import { isSameDay, toIsoDate } from '../lib/dates';
import { useNow } from '../lib/useNow';
import { eventsByDay } from './events';
import { layoutDay, minutesIntoDay, type CalendarEvent } from './layout';

export type CalendarColumn = { id: string; name: string };

const HOURS = Array.from({ length: 24 }, (_, hour) => hour);
const time = new Intl.DateTimeFormat('de-DE', { hour: '2-digit', minute: '2-digit' });

function columnRange(event: CalendarEvent, columnIds: string[]): [number, number] | null {
  const columns = event.participantIds.map((id) => columnIds.indexOf(id)).filter((i) => i >= 0);
  if (columns.length === 0) return null;
  return [Math.min(...columns), Math.max(...columns)];
}

/**
 * Tagesansicht von 0 bis 24 Uhr mit einer Spalte pro Person.
 * Gemeinsame Termine liegen als ein Block über den Spalten aller Beteiligten,
 * ganztägige Termine stehen über der Zeitachse.
 */
export function DayView({
  day,
  columns,
  events,
  onEventClick,
}: {
  day: Date;
  columns: CalendarColumn[];
  events: CalendarEvent[];
  onEventClick?: (id: string) => void;
}) {
  const now = useNow();
  const isToday = isSameDay(day, now);
  const columnIds = columns.map((c) => c.id);
  const positioned = layoutDay(events, columnIds, day);
  const allDay = (eventsByDay(events).get(toIsoDate(day)) ?? []).filter((e) => e.allDay);
  const gridRef = useRef<HTMLDivElement>(null);
  const dayKey = day.toDateString();

  // Beim Öffnen zur aktuellen Uhrzeit (heute) bzw. auf 7 Uhr (andere Tage) scrollen
  useEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;
    const hourHeight = grid.getBoundingClientRect().height / 24;
    const targetHour = isToday ? Math.max(0, new Date().getHours() - 1) : 7;
    const top = grid.getBoundingClientRect().top + window.scrollY + targetHour * hourHeight;
    window.scrollTo({ top: top - window.innerHeight / 4 });
  }, [dayKey, isToday]);

  const gridStyle = { '--calendar-columns': columns.length } as CSSProperties;
  const showPeople = columns.length > 1;

  return (
    <div className="day-view" style={gridStyle}>
      {(showPeople || allDay.length > 0) && (
        <div className="day-view-header">
          {showPeople && (
            <div className="day-view-row">
              <span className="day-view-gutter" />
              {columns.map((column) => (
                <span key={column.id} className="day-view-person">
                  {column.name}
                </span>
              ))}
            </div>
          )}
          {allDay.length > 0 && (
            <div className="day-view-row">
              <span className="day-view-gutter day-view-allday-label">ganztags</span>
              {allDay.map((event) => {
                const range = columnRange(event, columnIds);
                if (!range) return null;
                return (
                  <button
                    key={event.id}
                    type="button"
                    className={range[1] > range[0] ? 'event-chip shared' : 'event-chip'}
                    style={{ gridColumn: `${range[0] + 2} / ${range[1] + 3}` }}
                    onClick={() => onEventClick?.(event.id)}
                  >
                    {event.title}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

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
            <button
              type="button"
              key={event.id}
              className={shared ? 'calendar-event shared' : 'calendar-event'}
              onClick={() => onEventClick?.(event.id)}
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
            </button>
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
