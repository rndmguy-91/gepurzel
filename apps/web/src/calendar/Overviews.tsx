import {
  addDays,
  formatMonthShort,
  startOfMonth,
  isSameDay,
  isSameMonth,
  monthGrid,
  startOfWeek,
  toIsoDate,
  WEEKDAYS_SHORT,
} from '../lib/dates';
import { entryClass, eventsByDay } from './events';
import type { CalendarEvent } from './layout';

/** Höchstens so viele Einträge pro Tag, der Rest als „+n“. */
const MAX_PER_DAY = 3;

function DayEntries({ events }: { events: CalendarEvent[] }) {
  const shown = events.slice(0, MAX_PER_DAY);
  const more = events.length - shown.length;
  return (
    <span className="day-entries">
      {shown.map((event) => (
        <span
          key={event.key}
          className={entryClass('mini-event', event)}
          data-color={event.color ?? undefined}
        >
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
          data-date={toIsoDate(d)}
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

/** Ein Monat im endlosen Monatsscrollen: Titel und Tage mit bis zu drei Einträgen. */
export function MonthSection({
  month,
  byDay,
  onSelectDay,
}: {
  month: Date;
  byDay: Map<string, CalendarEvent[]>;
  onSelectDay: (day: Date) => void;
}) {
  const today = new Date();
  const first = startOfMonth(month);
  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const leading = (first.getDay() + 6) % 7;
  return (
    <div className="month-section">
      {/* Monatsname über der Spalte des ersten Tages, wie im Apple-Kalender */}
      <h2 className="month-section-title" style={{ paddingLeft: `calc(${leading} * 100% / 7)` }}>
        {formatMonthShort.format(month)}
      </h2>
      <div className="month-view">
        {Array.from({ length: leading }, (_, i) => (
          <span key={`leer-${i}`} />
        ))}
        {Array.from({ length: daysInMonth }, (_, i) => {
          const d = new Date(month.getFullYear(), month.getMonth(), i + 1);
          return (
            <button
              key={i}
              type="button"
              className="month-day"
              data-date={toIsoDate(d)}
              onClick={() => onSelectDay(d)}
              aria-label={d.toLocaleDateString('de-DE', { day: 'numeric', month: 'long' })}
            >
              <DayNumber day={d} today={today} />
              <DayEntries events={byDay.get(toIsoDate(d)) ?? []} />
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Ein Jahr im endlosen Jahresscrollen: zwölf kleine Monate, Punkte für Tage mit Terminen. */
export function YearSection({
  year,
  byDay,
  onSelectMonth,
}: {
  year: number;
  byDay: Map<string, CalendarEvent[]>;
  onSelectMonth: (month: Date) => void;
}) {
  const today = new Date();
  return (
    <div className="year-section">
      <h2 className="year-section-title">{year}</h2>
      <div className="year-view">
        {Array.from({ length: 12 }, (_, m) => new Date(year, m, 1)).map((month) => (
          <button
            key={month.getMonth()}
            type="button"
            className="year-month"
            data-month={toIsoDate(month)}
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
    </div>
  );
}

export function WeekdayHeader() {
  return (
    <div className="weekday-header">
      {WEEKDAYS_SHORT.map((w) => (
        <span key={w} className="weekday">
          {w}
        </span>
      ))}
    </div>
  );
}
