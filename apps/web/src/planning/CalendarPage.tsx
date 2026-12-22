import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { CalendarBlankIcon, UsersIcon } from '@phosphor-icons/react';
import { toAgendaEntries, type CalendarEventDto, type Me, type TodoDto } from '@gepurzel/shared';
import { DayView, type CalendarColumn } from '../calendar/DayView';
import { EventSheet } from '../calendar/EventSheet';
import { eventsByDay } from '../calendar/events';
import type { CalendarEvent } from '../calendar/layout';
import { InfiniteScroller } from '../calendar/InfiniteScroller';
import { MonthSection, WeekdayHeader, WeekView, YearSection } from '../calendar/Overviews';
import { Menu } from '../components/Menu';
import {
  useEvents,
  useMembers,
  usePatchTodo,
  useScheduledTodos,
  useToggleTodo,
} from '../data/hooks';
import {
  addDays,
  addMonths,
  formatMonth,
  formatShortDate,
  fromIsoDate,
  isSameMonth,
  startOfDay,
  startOfMonth,
  startOfWeek,
  toIsoDate,
} from '../lib/dates';
import { usePinch, useSwipe } from '../lib/gestures';
import { withTransition, type TransitionKind } from '../lib/viewTransition';
import { suggestedStart } from '../todos/schedule';
import { TodoSheet } from '../todos/TodoSheet';
import { useCreateDefaults, usePlanning } from './PlanningPage';

type Mode = 'geteilt' | 'kalender';
/** Zoomstufen der normalen Kalenderansicht, von grob nach fein */
const ZOOMS = ['jahr', 'monat', 'woche', 'tag'] as const;
type Zoom = (typeof ZOOMS)[number];

const MODES = [
  { value: 'geteilt' as const, label: 'Geteilt (pro Person)', icon: UsersIcon },
  { value: 'kalender' as const, label: 'Kalender', icon: CalendarBlankIcon },
];

const formatDayTitle = new Intl.DateTimeFormat('de-DE', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
});

function weekTitle(day: Date): string {
  const start = startOfWeek(day);
  const end = addDays(start, 6);
  return start.getMonth() === end.getMonth()
    ? `${start.getDate()}.–${formatShortDate.format(end)}`
    : `${formatShortDate.format(start)} – ${formatShortDate.format(end)}`;
}

/** Höhe der festen Kopfzeile, für Sprungziele beim Scrollen */
function headerOffset(): number {
  // Kopfzeile plus (im Monat) die feste Wochentagszeile
  return Math.max(
    0,
    ...[...document.querySelectorAll('.calendar-header, .weekday-header')].map(
      (el) => el.getBoundingClientRect().bottom,
    ),
  );
}

const parseZoom = (value: string | null): Zoom => ZOOMS.find((z) => z === value) ?? 'monat';

interface CalendarState {
  mode: Mode;
  zoom: Zoom;
  day: Date;
}

function stateFromParams(params: URLSearchParams): CalendarState {
  const dayParam = params.get('datum');
  return {
    mode: params.get('modus') === 'kalender' ? 'kalender' : 'geteilt',
    zoom: parseZoom(params.get('zoom')),
    day:
      dayParam && /^\d{4}-\d{2}-\d{2}$/.test(dayParam)
        ? fromIsoDate(dayParam)
        : startOfDay(new Date()),
  };
}

/**
 * Planung › Kalender. Oben die Chip-Reihe von Planung mit dem gemeinsamen Plus, darunter
 * (beides fest beim Scrollen) Monat, Woche oder Tag und der Wechsel der Ansicht.
 */
export function CalendarPage({ me }: { me: Me }) {
  const { toolbar, openCreate } = usePlanning();
  const [params, setParams] = useSearchParams();
  // Eigener Zustand statt direkt der URL: nur so lässt sich der Wechsel synchron rendern
  // und damit animieren. Die URL wird nachgeführt (Link teilen, Neuladen).
  const [state, setState] = useState(() => stateFromParams(params));
  const { mode, zoom, day } = state;
  useEffect(() => {
    setParams(
      { modus: mode, zoom, datum: toIsoDate(day) },
      { replace: true, preventScrollReset: true },
    );
  }, [mode, zoom, day, setParams]);

  const level: Zoom | 'geteilt' = mode === 'geteilt' ? 'geteilt' : zoom;
  const scrolling = level === 'monat' || level === 'jahr';

  // Beim Scrollen: was gerade oben steht (Überschrift) und welcher Bereich geladen ist
  const [visible, setVisible] = useState(day);
  // Erhöht sich beim Tippen auf die Überschrift: springt auch innerhalb desselben Monats zurück
  const [jump, setJump] = useState(0);
  const [loaded, setLoaded] = useState<[Date, Date]>([day, day]);

  const [from, to] = useMemo((): [Date, Date] => {
    switch (level) {
      case 'woche':
        return [startOfWeek(day), addDays(startOfWeek(day), 7)];
      case 'monat':
        return [startOfWeek(startOfMonth(loaded[0])), addDays(addMonths(loaded[1], 1), 7)];
      case 'jahr':
        return [
          new Date(loaded[0].getFullYear(), 0, 1),
          new Date(loaded[1].getFullYear() + 1, 0, 1),
        ];
      default:
        return [startOfDay(day), addDays(startOfDay(day), 1)];
    }
  }, [level, day, loaded]);

  const events = useEvents(from, to);
  // Eingeplante Aufgaben desselben Zeitraums: erscheinen direkt aus dem Aufgaben-Datensatz
  const tasks = useScheduledTodos(toIsoDate(from), toIsoDate(addDays(to, -1)));
  const members = useMembers();
  const toggleTask = useToggleTodo();
  const patchTask = usePatchTodo();
  const calendarEvents = useMemo(
    () => toAgendaEntries(events.data, tasks.data),
    [events.data, tasks.data],
  );
  const byDay = useMemo(() => eventsByDay(calendarEvents), [calendarEvents]);
  // Bearbeiten bestehender Einträge; Neues legt das gemeinsame Plus von Planung an
  const [sheet, setSheet] = useState<CalendarEventDto | null>(null);
  const [taskSheet, setTaskSheet] = useState<{ open: boolean; task: TodoDto | null }>({
    open: false,
    task: null,
  });

  const go = useCallback(
    (
      next: Partial<CalendarState>,
      kind: TransitionKind = 'fade',
      origin?: { x: number; y: number },
    ) => {
      withTransition(
        kind,
        () => {
          const nextDay = next.day ?? day;
          setVisible(nextDay);
          setState({ mode: next.mode ?? mode, zoom: next.zoom ?? zoom, day: nextDay });
        },
        origin,
      );
    },
    [day, mode, zoom],
  );

  // ---------- Gesten ----------
  const body = useRef<HTMLDivElement>(null);
  // Letzter Berührungspunkt: Antippen eines Tages zoomt von dort aus hinein
  const lastPointer = useRef<{ x: number; y: number } | undefined>(undefined);
  const dateAt = (at: { x: number; y: number }): Date | null => {
    const el = document
      .elementFromPoint(at.x, at.y)
      ?.closest<HTMLElement>('[data-date],[data-month]');
    const value = el?.dataset['date'] ?? el?.dataset['month'];
    return value ? fromIsoDate(value) : null;
  };

  usePinch(body, {
    onZoomIn: (at) => {
      const target = dateAt(at);
      if (level === 'jahr') {
        go({ zoom: 'monat', day: target ?? startOfMonth(visible) }, 'zoom-in', at);
      } else if (level === 'monat') {
        const fallback = isSameMonth(visible, new Date()) ? new Date() : startOfMonth(visible);
        go({ zoom: 'woche', day: target ?? fallback }, 'zoom-in', at);
      } else if (level === 'woche') {
        go({ zoom: 'tag', day: target ?? day }, 'zoom-in', at);
      }
    },
    onZoomOut: (at) => {
      if (level === 'geteilt') go({ mode: 'kalender', zoom: 'woche' }, 'zoom-out', at);
      else if (level === 'tag') go({ zoom: 'woche' }, 'zoom-out', at);
      else if (level === 'woche') go({ zoom: 'monat' }, 'zoom-out', at);
      else if (level === 'monat') go({ zoom: 'jahr', day: startOfMonth(visible) }, 'zoom-out', at);
    },
  });

  const swipeStep = level === 'woche' ? 7 : 1;
  useSwipe(body, {
    onLeft: () => {
      if (!scrolling) go({ day: addDays(day, swipeStep) }, 'next');
    },
    onRight: () => {
      if (!scrolling) go({ day: addDays(day, -swipeStep) }, 'prev');
    },
  });

  // ---------- Darstellung ----------
  const title =
    level === 'jahr'
      ? String(visible.getFullYear())
      : level === 'monat'
        ? formatMonth.format(visible)
        : level === 'woche'
          ? weekTitle(day)
          : formatDayTitle.format(day);

  // Eigene Spalte zuerst, danach die anderen Personen des Haushalts
  const columns: CalendarColumn[] = [...(members.data ?? [])]
    .sort((a, b) => Number(b.id === me.user.id) - Number(a.id === me.user.id))
    .map((m) => ({ id: m.id, name: m.displayName }));
  const singleColumnEvents = calendarEvents.map((e) => ({ ...e, personIds: ['alle'] }));
  // Aufgaben des Tages ohne Uhrzeit (stehen über der Zeitachse)
  const dayTasks = (tasks.data ?? []).filter((t) =>
    t.slots.some((s) => s.plannedDate === toIsoDate(day) && s.startMinute === null),
  );
  const openEntry = (entry: CalendarEvent) => {
    if (entry.type === 'task') {
      const task = tasks.data?.find((t) => t.id === entry.id);
      if (task) setTaskSheet({ open: true, task });
      return;
    }
    setSheet(events.data?.find((e) => e.id === entry.id) ?? null);
  };
  const onToggleTask = (id: string, done: boolean) => toggleTask.mutate({ id, done });
  const openTask = (task: TodoDto) => setTaskSheet({ open: true, task });
  const dayLevel = level === 'geteilt' || level === 'tag';
  const sheetDay = dayLevel ? day : startOfDay(new Date());
  // Plus im Kalender: für den gezeigten Tag (in Tagesansichten mit der nächsten freien Zeit)
  useCreateDefaults(() => ({
    kind: 'event',
    schedule: {
      plannedDate: toIsoDate(sheetDay),
      startMinute: dayLevel ? suggestedStart(toIsoDate(sheetDay)) : null,
      durationMinutes: dayLevel ? 60 : null,
    },
  }));
  // Tippen auf eine freie Uhrzeit: neuer Eintrag genau dort
  const createAt = (minute: number) =>
    openCreate({
      kind: 'event',
      schedule: { plannedDate: toIsoDate(day), startMinute: minute, durationMinutes: 60 },
    });
  // Ziehen bzw. Dauer ändern einer Aufgabe im Raster
  // Nur der gezogene Termin ändert sich, die anderen Termine der Aufgabe bleiben
  const moveTask = (key: string, startMinute: number, durationMinutes: number) => {
    const entry = calendarEvents.find((e) => e.key === key);
    const task = tasks.data?.find((t) => t.id === entry?.id);
    if (!entry || !task) return;
    const slots = task.slots.map((s, i) =>
      i === entry.slot ? { ...s, startMinute, durationMinutes } : s,
    );
    patchTask.mutate({ id: task.id, patch: { slots } });
  };
  const CurrentModeIcon = mode === 'geteilt' ? UsersIcon : CalendarBlankIcon;

  /** Zu heute: im Kalender-Modus der Monat mit dem heutigen Tag, in der geteilten Ansicht der Tag */
  const goToday = () => {
    setJump((j) => j + 1);
    const today = startOfDay(new Date());
    go(mode === 'kalender' ? { zoom: 'monat', day: today } : { day: today });
  };

  return (
    <main className="page calendar-page">
      <header className="calendar-header">
        {toolbar}
        <div className="calendar-title-row">
          <button
            type="button"
            className="calendar-title"
            onClick={goToday}
            title="Zu heute springen"
          >
            <h2>{title}</h2>
          </button>
          <Menu
            label="Ansicht wählen"
            triggerClassName="fab secondary"
            trigger={<CurrentModeIcon className="icon-md" aria-hidden />}
            items={MODES}
            value={mode}
            onSelect={(value) =>
              go({ mode: value, zoom: value === 'kalender' ? 'monat' : zoom, day })
            }
          />
        </div>
      </header>

      <div
        ref={body}
        className="calendar-body"
        onPointerDown={(e) => (lastPointer.current = { x: e.clientX, y: e.clientY })}
      >
        {level === 'geteilt' && columns.length > 0 && (
          <DayView
            day={day}
            columns={columns}
            events={calendarEvents}
            dayTasks={dayTasks}
            onEntryClick={openEntry}
            onTaskClick={openTask}
            onToggleTask={onToggleTask}
            onCreateAt={createAt}
            onMoveTask={moveTask}
          />
        )}
        {level === 'tag' && (
          <DayView
            day={day}
            columns={[{ id: 'alle', name: 'Alle' }]}
            events={singleColumnEvents}
            dayTasks={dayTasks.map((t) => ({ ...t, assigneeIds: [] }))}
            onEntryClick={openEntry}
            onTaskClick={openTask}
            onToggleTask={onToggleTask}
            onCreateAt={createAt}
            onMoveTask={moveTask}
          />
        )}
        {level === 'woche' && (
          <WeekView
            day={day}
            events={calendarEvents}
            onSelectDay={(d) => go({ zoom: 'tag', day: d }, 'zoom-in', lastPointer.current)}
          />
        )}
        {level === 'monat' && (
          <>
            <WeekdayHeader />
            <InfiniteScroller
              key={`monat-${toIsoDate(startOfMonth(day))}-${jump}`}
              anchor={startOfMonth(day)}
              step={(anchor, offset) => addMonths(anchor, offset)}
              topOffset={headerOffset}
              onVisibleChange={setVisible}
              onRangeChange={(first, last) => setLoaded([first, last])}
              render={(month) => (
                <MonthSection
                  month={month}
                  byDay={byDay}
                  onSelectDay={(d) => go({ zoom: 'tag', day: d }, 'zoom-in', lastPointer.current)}
                />
              )}
            />
          </>
        )}
        {level === 'jahr' && (
          <InfiniteScroller
            key={`jahr-${day.getFullYear()}-${jump}`}
            anchor={new Date(day.getFullYear(), 0, 1)}
            step={(anchor, offset) => new Date(anchor.getFullYear() + offset, 0, 1)}
            topOffset={headerOffset}
            onVisibleChange={setVisible}
            onRangeChange={(first, last) => setLoaded([first, last])}
            render={(year) => (
              <YearSection
                year={year.getFullYear()}
                byDay={byDay}
                onSelectMonth={(m) => go({ zoom: 'monat', day: m }, 'zoom-in', lastPointer.current)}
              />
            )}
          />
        )}
      </div>

      <button type="button" className="today-button" onClick={goToday}>
        Heute
      </button>

      <EventSheet
        open={sheet !== null}
        me={me}
        event={sheet}
        defaultDay={sheetDay}
        onClose={() => setSheet(null)}
      />
      <TodoSheet
        open={taskSheet.open}
        todo={taskSheet.task}
        onClose={() => setTaskSheet({ open: false, task: null })}
      />
    </main>
  );
}
