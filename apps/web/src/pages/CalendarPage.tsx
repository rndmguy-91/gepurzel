import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { CaretLeftIcon, CaretRightIcon } from '@phosphor-icons/react';
import type { CalendarEventDto, Me } from '@gepurzel/shared';
import { DayView, type CalendarColumn } from '../calendar/DayView';
import { EventSheet } from '../calendar/EventSheet';
import { toCalendarEvents } from '../calendar/events';
import { MonthView, WeekView, YearView } from '../calendar/Overviews';
import { AddButton } from '../components/AddButton';
import { PageHeader } from '../components/PageHeader';
import { useEvents, useMembers } from '../data/hooks';
import {
  addDays,
  addMonths,
  formatLongDay,
  formatMonth,
  formatShortDate,
  fromIsoDate,
  monthGrid,
  startOfDay,
  startOfWeek,
  toIsoDate,
} from '../lib/dates';

const VIEWS = [
  { id: 'geteilt', label: 'Geteilt' },
  { id: 'tag', label: 'Tag' },
  { id: 'woche', label: 'Woche' },
  { id: 'monat', label: 'Monat' },
  { id: 'jahr', label: 'Jahr' },
] as const;
type View = (typeof VIEWS)[number]['id'];

/** Zeitraum, für den Termine geladen werden. */
function range(view: View, day: Date): [Date, Date] {
  switch (view) {
    case 'woche': {
      const start = startOfWeek(day);
      return [start, addDays(start, 7)];
    }
    case 'monat': {
      const grid = monthGrid(day);
      return [grid[0]!, addDays(grid.at(-1)!, 1)];
    }
    case 'jahr':
      return [new Date(day.getFullYear(), 0, 1), new Date(day.getFullYear() + 1, 0, 1)];
    default:
      return [startOfDay(day), addDays(startOfDay(day), 1)];
  }
}

function step(view: View, day: Date, direction: 1 | -1): Date {
  switch (view) {
    case 'woche':
      return addDays(day, 7 * direction);
    case 'monat':
      return addMonths(day, direction);
    case 'jahr':
      return new Date(day.getFullYear() + direction, 0, 1);
    default:
      return addDays(day, direction);
  }
}

function title(view: View, day: Date): string {
  switch (view) {
    case 'woche': {
      const start = startOfWeek(day);
      return `${formatShortDate.format(start)} – ${formatShortDate.format(addDays(start, 6))}`;
    }
    case 'monat':
      return formatMonth.format(day);
    case 'jahr':
      return String(day.getFullYear());
    default:
      return 'Kalender';
  }
}

export function CalendarPage({ me }: { me: Me }) {
  const [params, setParams] = useSearchParams();
  const view = VIEWS.find((v) => v.id === params.get('ansicht'))?.id ?? 'geteilt';
  const dayParam = params.get('datum');
  const day =
    dayParam && /^\d{4}-\d{2}-\d{2}$/.test(dayParam)
      ? fromIsoDate(dayParam)
      : startOfDay(new Date());

  const [from, to] = range(view, day);
  const events = useEvents(from, to);
  const members = useMembers();
  const calendarEvents = toCalendarEvents(events.data);
  const [sheet, setSheet] = useState<{ open: boolean; event: CalendarEventDto | null }>({
    open: false,
    event: null,
  });

  function navigate(nextView: View, nextDay: Date) {
    setParams({ ansicht: nextView, datum: toIsoDate(nextDay) }, { replace: nextView === view });
  }

  // Eigene Spalte zuerst, danach die anderen Personen des Haushalts
  const columns: CalendarColumn[] = [...(members.data ?? [])]
    .sort((a, b) => Number(b.id === me.user.id) - Number(a.id === me.user.id))
    .map((m) => ({ id: m.id, name: m.displayName }));

  // Tagesansicht ohne Personen: alle Termine in einer Spalte
  const singleColumnEvents = calendarEvents.map((e) => ({ ...e, participantIds: ['alle'] }));

  const openEvent = (id: string) =>
    setSheet({ open: true, event: events.data?.find((e) => e.id === id) ?? null });
  const isCurrent = toIsoDate(range(view, new Date())[0]) === toIsoDate(from);
  const isDayView = view === 'geteilt' || view === 'tag';

  return (
    <main className="page calendar-page">
      <PageHeader
        title={title(view, day)}
        subtitle={isDayView ? formatLongDay.format(day) : undefined}
        action={
          <AddButton label="Neuer Termin" onClick={() => setSheet({ open: true, event: null })} />
        }
      />

      <div className="calendar-controls">
        <nav className="segmented compact" aria-label="Ansicht">
          {VIEWS.map((v) => (
            <button
              key={v.id}
              type="button"
              className={v.id === view ? 'segment active' : 'segment'}
              aria-pressed={v.id === view}
              onClick={() => navigate(v.id, day)}
            >
              {v.label}
            </button>
          ))}
        </nav>
        <div className="day-nav">
          <button
            className="button secondary icon-button"
            onClick={() => navigate(view, step(view, day, -1))}
            aria-label="Zurück"
          >
            <CaretLeftIcon className="icon-sm" aria-hidden />
          </button>
          <button
            className="button secondary"
            onClick={() => navigate(view, startOfDay(new Date()))}
            disabled={isCurrent}
          >
            Heute
          </button>
          <button
            className="button secondary icon-button"
            onClick={() => navigate(view, step(view, day, 1))}
            aria-label="Weiter"
          >
            <CaretRightIcon className="icon-sm" aria-hidden />
          </button>
        </div>
      </div>

      {view === 'geteilt' && columns.length > 0 && (
        <DayView day={day} columns={columns} events={calendarEvents} onEventClick={openEvent} />
      )}
      {view === 'tag' && (
        <DayView
          day={day}
          columns={[{ id: 'alle', name: 'Alle' }]}
          events={singleColumnEvents}
          onEventClick={openEvent}
        />
      )}
      {view === 'woche' && (
        <WeekView day={day} events={calendarEvents} onSelectDay={(d) => navigate('geteilt', d)} />
      )}
      {view === 'monat' && (
        <MonthView
          month={day}
          events={calendarEvents}
          onSelectDay={(d) => navigate('geteilt', d)}
        />
      )}
      {view === 'jahr' && (
        <YearView
          year={day.getFullYear()}
          events={calendarEvents}
          onSelectMonth={(m) => navigate('monat', m)}
        />
      )}

      <EventSheet
        open={sheet.open}
        me={me}
        event={sheet.event}
        defaultDay={isDayView ? day : startOfDay(new Date())}
        onClose={() => setSheet({ open: false, event: null })}
      />
    </main>
  );
}
