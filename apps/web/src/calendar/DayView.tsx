import { useEffect, useRef, type CSSProperties, type MouseEvent } from 'react';
import type { TodoDto } from '@gepurzel/shared';
import { Checkbox } from '../components/Checkbox';
import { isSameDay, toIsoDate } from '../lib/dates';
import { useNow } from '../lib/useNow';
import { entryClass, eventsByDay } from './events';
import { columnsOf, layoutDay, minutesIntoDay, type CalendarEvent } from './layout';
import { useTaskDrag } from './useTaskDrag';

export type CalendarColumn = { id: string; name: string };

const HOURS = Array.from({ length: 24 }, (_, hour) => hour);
const time = new Intl.DateTimeFormat('de-DE', { hour: '2-digit', minute: '2-digit' });
/** Minuten ab 0 Uhr als HH:MM */
const clock = (minute: number) =>
  `${String(Math.floor(minute / 60) % 24).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;

function columnRange(event: Pick<CalendarEvent, 'personIds'>, columnIds: string[]) {
  const columns = columnsOf(event, columnIds);
  if (columns.length === 0) return null;
  return [Math.min(...columns), Math.max(...columns)] as const;
}

/**
 * Tagesansicht von 0 bis 24 Uhr mit einer Spalte pro Person.
 * Termine und eingeplante Aufgaben teilen sich das Raster: Gemeinsame Einträge liegen als
 * ein Block über den Spalten aller Beteiligten. Aufgaben tragen ein Häkchen zum direkten
 * Abhaken, erledigte bleiben zurückhaltend sichtbar. Ganztägige Termine und Aufgaben des
 * Tages ohne Uhrzeit stehen über der Zeitachse.
 * Tippen auf eine freie Stelle legt dort einen Eintrag an; Aufgaben lassen sich ziehen
 * (auf dem Handy: halten, dann ziehen) und über den Griff unten in der Dauer ändern.
 */
export function DayView({
  day,
  columns,
  events,
  dayTasks = [],
  onEntryClick,
  onTaskClick,
  onToggleTask,
  onCreateAt,
  onMoveTask,
}: {
  day: Date;
  columns: CalendarColumn[];
  events: CalendarEvent[];
  /** Aufgaben dieses Tages ohne Uhrzeit (belegen keinen Zeitraum) */
  dayTasks?: TodoDto[];
  onEntryClick?: (entry: CalendarEvent) => void;
  onTaskClick?: (task: TodoDto) => void;
  onToggleTask?: (id: string, done: boolean) => void;
  /** Tippen auf eine freie Uhrzeit (Minuten ab 0 Uhr, auf halbe Stunden gerundet) */
  onCreateAt?: (minute: number) => void;
  /** Aufgabe verschoben oder in der Dauer geändert */
  /** Aufgaben-Termin gezogen: `key` des Eintrags (Aufgabe und welcher ihrer Termine) */
  onMoveTask?: (key: string, startMinute: number, durationMinutes: number) => void;
}) {
  const now = useNow();
  const isToday = isSameDay(day, now);
  const columnIds = columns.map((c) => c.id);
  const positioned = layoutDay(events, columnIds, day);
  const allDay = (eventsByDay(events).get(toIsoDate(day)) ?? []).filter((e) => e.allDay);
  const gridRef = useRef<HTMLDivElement>(null);
  const dayKey = day.toDateString();
  const drag = useTaskDrag(gridRef, onMoveTask);

  function onGridClick(e: MouseEvent<HTMLDivElement>) {
    if (!onCreateAt || drag.consumeClick()) return;
    if ((e.target as HTMLElement).closest('.calendar-event, .day-view-now')) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const minute = Math.floor((((e.clientY - rect.top) / rect.height) * 24 * 60) / 30) * 30;
    onCreateAt(Math.min(Math.max(minute, 0), 23 * 60 + 30));
  }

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
      {(showPeople || allDay.length > 0 || dayTasks.length > 0) && (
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
                    key={event.key}
                    type="button"
                    className={entryClass('event-chip', event)}
                    data-color={event.color ?? undefined}
                    style={{ gridColumn: `${range[0] + 2} / ${range[1] + 3}` }}
                    onClick={() => onEntryClick?.(event)}
                  >
                    {event.title}
                  </button>
                );
              })}
            </div>
          )}
          {dayTasks.length > 0 && (
            <div className="day-view-row">
              <span className="day-view-gutter day-view-allday-label">Aufgaben</span>
              {dayTasks.map((task) => {
                const range = columnRange({ personIds: task.assigneeIds }, columnIds);
                if (!range) return null;
                return (
                  <span
                    key={task.id}
                    className={task.done ? 'task-chip done' : 'task-chip'}
                    style={{ gridColumn: `${range[0] + 2} / ${range[1] + 3}` }}
                  >
                    <Checkbox
                      checked={task.done}
                      label={task.done ? `${task.title} wieder öffnen` : `${task.title} erledigt`}
                      onChange={(done) => onToggleTask?.(task.id, done)}
                    />
                    <button type="button" onClick={() => onTaskClick?.(task)}>
                      {task.title}
                    </button>
                  </span>
                );
              })}
            </div>
          )}
        </div>
      )}

      <div className="day-view-grid" ref={gridRef} onClick={onGridClick}>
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
          {positioned.map(({ event, startMinute, endMinute, firstColumn, lastColumn }) => {
            const preview = drag.preview?.id === event.key ? drag.preview : null;
            const start = preview?.startMinute ?? startMinute;
            const duration = preview?.durationMinutes ?? endMinute - startMinute;
            const style = {
              '--event-start': start,
              '--event-duration': duration,
              gridColumn: `${firstColumn + 1} / ${lastColumn + 2}`,
            } as CSSProperties;
            const times = preview
              ? `${clock(start)} – ${clock(start + duration)}`
              : event.occupies
                ? `${time.format(event.start)} – ${time.format(event.end)}`
                : time.format(event.start);
            // Nur offene Aufgaben, die an diesem Tag beginnen, lassen sich ziehen
            const draggable =
              event.type === 'task' && !event.done && isSameDay(event.start, day) && onMoveTask;
            if (event.type === 'task') {
              // Aufgabe: Häkchen und Öffnen getrennt (keine verschachtelten Buttons)
              return (
                <div
                  key={event.key}
                  className={`${entryClass('calendar-event', event)}${preview ? ' dragging' : ''}`}
                  data-color={event.color ?? undefined}
                  style={style}
                >
                  <Checkbox
                    checked={event.done}
                    label={event.done ? `${event.title} wieder öffnen` : `${event.title} erledigt`}
                    onChange={(done) => onToggleTask?.(event.id, done)}
                  />
                  <button
                    type="button"
                    onClick={() => !drag.consumeClick() && onEntryClick?.(event)}
                    {...(draggable
                      ? drag.bind(event.key, startMinute, endMinute - startMinute, 'move')
                      : {})}
                  >
                    <strong>{event.title}</strong>
                    <span>{times}</span>
                  </button>
                  {draggable && (
                    <span
                      className="resize-handle"
                      aria-hidden
                      {...drag.bind(event.key, startMinute, endMinute - startMinute, 'resize')}
                    />
                  )}
                </div>
              );
            }
            return (
              <button
                type="button"
                key={event.key}
                className={entryClass('calendar-event', event)}
                data-color={event.color ?? undefined}
                onClick={() => onEntryClick?.(event)}
                style={style}
              >
                <strong>{event.title}</strong>
                <span>{times}</span>
              </button>
            );
          })}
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
