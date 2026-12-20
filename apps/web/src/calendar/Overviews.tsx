import {
  addDays,
  formatMonthShort,
  isSameDay,
  isSameMonth,
  monthGrid,
  startOfWeek,
  toIsoDate,
  WEEKDAYS_SHORT,
} from '../lib/dates';
import { eventsByDay, isShared } from './events';
import type { CalendarEvent } from './layout';

/** Höchstens so viele Einträge pro Tag, der Rest als „+n“. */
const MAX_PER_DAY = 3;

function DayEntries({ events }: { events: CalendarEvent[] }) {
  const shown = events.slice(0, MAX_PER_DAY);
  const more = events.length - shown.length;
  return (
    <span className="day-entries">
      {shown.map((event) => (
        <span key={event.id} className={isShared(event) ? 'mini-event shared' : 'mini-event'}>
          {event.title}
        </span>
      ))}
      {more > 0 && <span className="mini-more">+{more}</span>}
    </span>
  );
}

function DayNumber({ day, today }: { day: Date; today: Date }) {
  return (
    <span className={isSameDay(day, today) ? 'day-number today' : 'day-number'}>
      {day.getDate()}
    </span>
  );
}

/** Woche: sieben Spalten mit bis zu drei Einträgen pro Tag. */
export function WeekView({
  day,
  events,
  onSelectDay,
}: {
  day: Date;
  events: CalendarEvent[];
  onSelectDay: (day: Date) => void;
}) {
  const today = new Date();
  const byDay = eventsByDay(events);
  const days = Array.from({ length: 7 }, (_, i) => addDays(startOfWeek(day), i));
  return (
    <div className="week-view">
      {days.map((d, i) => (
        <button
          key={d.toISOString()}
          type="button"
          className="week-day"
          onClick={() => onSelectDay(d)}
          aria-label={d.toLocaleDateString('de-DE', {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
          })}
        >
          <span className="week-day-head">
            <span className="weekday">{WEEKDAYS_SHORT[i]}</span>
            <DayNumber day={d} today={today} />
          </span>
          <DayEntries events={byDay.get(toIsoDate(d)) ?? []} />
        </button>
      ))}
    </div>
  );
}

/** Monat: Raster mit bis zu drei Einträgen pro Tag. */
export function MonthView({
  month,
  events,
  onSelectDay,
}: {
  month: Date;
  events: CalendarEvent[];
  onSelectDay: (day: Date) => void;
}) {
  const today = new Date();
  const byDay = eventsByDay(events);
  return (
    <div className="month-view">
      {WEEKDAYS_SHORT.map((w) => (
        <span key={w} className="weekday">
          {w}
        </span>
      ))}
      {monthGrid(month).map((d) => (
        <button
          key={d.toISOString()}
          type="button"
          className={isSameMonth(d, month) ? 'month-day' : 'month-day outside'}
          onClick={() => onSelectDay(d)}
          aria-label={d.toLocaleDateString('de-DE', { day: 'numeric', month: 'long' })}
        >
          <DayNumber day={d} today={today} />
          <DayEntries events={byDay.get(toIsoDate(d)) ?? []} />
        </button>
      ))}
    </div>
  );
}

/** Jahr: zwölf kleine Monate, Punkte markieren Tage mit Terminen. */
export function YearView({
  year,
  events,
  onSelectMonth,
}: {
  year: number;
  events: CalendarEvent[];
  onSelectMonth: (month: Date) => void;
}) {
  const today = new Date();
  const byDay = eventsByDay(events);
  return (
    <div className="year-view">
      {Array.from({ length: 12 }, (_, m) => new Date(year, m, 1)).map((month) => (
        <button
          key={month.getMonth()}
          type="button"
          className="year-month"
          onClick={() => onSelectMonth(month)}
        >
          <span
            className={isSameMonth(month, today) ? 'year-month-name current' : 'year-month-name'}
          >
            {formatMonthShort.format(month)}
          </span>
          <span className="year-month-grid">
            {monthGrid(month).map((d) => (
              <span
                key={d.toISOString()}
                className={[
                  'year-day',
                  isSameMonth(d, month) ? '' : 'outside',
                  isSameDay(d, today) ? 'today' : '',
                  byDay.has(toIsoDate(d)) && isSameMonth(d, month) ? 'has-events' : '',
                ].join(' ')}
              >
                {d.getDate()}
              </span>
            ))}
          </span>
        </button>
      ))}
    </div>
  );
}
