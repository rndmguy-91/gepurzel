import { useState } from 'react';
import { Link } from 'react-router';
import { CaretRightIcon, PlusIcon } from '@phosphor-icons/react';
import {
  activeReminders,
  homeAgenda,
  localIsoDate,
  type CalendarEventDto,
  type Me,
  type ReminderDto,
  type TodoDto,
} from '@gepurzel/shared';
import { ReminderSheet } from '../planning/ReminderSheet';
import { AiBar } from '../components/AiBar';
import { PageHeader } from '../components/PageHeader';
import { useEvents, useMembers, useReminders, useTodos } from '../data/hooks';
import { ReminderStrip } from '../home/ReminderStrip';
import { Timeline } from '../home/Timeline';
import { addDays, startOfDay } from '../lib/dates';
import { useNow } from '../lib/useNow';
import { TodoRow } from '../todos/TodoRow';
import { TodoSheet } from '../todos/TodoSheet';

function greeting(date: Date): string {
  const hour = date.getHours();
  if (hour < 11) return 'Guten Morgen';
  if (hour < 18) return 'Hallo';
  return 'Guten Abend';
}

/**
 * Startseite als Tagesplanung:
 * - fällige Erinnerungen ganz oben (aus allen Quellen, siehe activeReminders)
 * - Tagesablauf: Termine und Aufgaben mit Uhrzeit, chronologisch
 * - Heute noch zu erledigen: Aufgaben des Tages ohne Uhrzeit, heute Fälliges, Verpasstes
 *   und Überfälliges
 * - ein Link zu allen weiteren offenen Aufgaben
 * Jede Aufgabe steht dabei genau einmal (Einordnung in @gepurzel/shared: homeAgenda).
 */
export function HomePage({ me }: { me: Me }) {
  // jede Minute neu: Laufendes, Verpasstes und der Tageswechsel aktualisieren sich von selbst
  const now = useNow();
  const today = startOfDay(now);
  const members = useMembers();
  const events = useEvents(today, addDays(today, 1));
  const todos = useTodos();
  const reminders = useReminders();
  const [taskSheet, setTaskSheet] = useState<{ open: boolean; todo: TodoDto | null }>({
    open: false,
    todo: null,
  });
  const [eventSheet, setEventSheet] = useState<CalendarEventDto | null>(null);
  const [reminderSheet, setReminderSheet] = useState<ReminderDto | null>(null);
  const openTodo = (todo: TodoDto | null) => setTaskSheet({ open: true, todo });

  // Fällige Erinnerungen; Aufgaben, an die sie erinnern, stehen nicht noch einmal darunter
  const active = activeReminders(reminders.data ?? [], now);
  const remindedTaskIds = new Set(
    active.flatMap((r) => (r.anchor.type === 'task' && r.anchor.id ? [r.anchor.id] : [])),
  );
  const agenda = homeAgenda({
    tasks: todos.data ?? [],
    events: events.data ?? [],
    now,
    remindedTaskIds,
  });

  /** Erinnerung antippen: Aufgabe bzw. Termin öffnen, eine eigenständige selbst */
  function openReminder(r: ReminderDto) {
    const task = r.anchor.type === 'task' && todos.data?.find((t) => t.id === r.anchor.id);
    const event = r.anchor.type === 'event' && events.data?.find((e) => e.id === r.anchor.id);
    if (task) openTodo(task);
    else if (event) setEventSheet(event);
    else setReminderSheet(r);
  }
  const loaded = todos.isSuccess && events.isSuccess;

  return (
    <main className="page has-floating-ai">
      <PageHeader
        title={`${greeting(now)}, ${me.user.displayName}`}
        subtitle={today.toLocaleDateString('de-DE', {
          weekday: 'long',
          day: 'numeric',
          month: 'long',
        })}
      />

      <ReminderStrip reminders={active} now={now} onOpen={openReminder} />

      <section className="section">
        <div className="section-head">
          <h2 className="section-title">Tagesablauf</h2>
          <Link to="/planung/kalender?modus=geteilt" className="section-link">
            Kalender <CaretRightIcon className="icon-sm" aria-hidden />
          </Link>
        </div>
        {agenda.timeline.length > 0 ? (
          <Timeline
            items={agenda.timeline}
            members={members.data}
            events={events.data ?? []}
            onOpenEvent={setEventSheet}
            onOpenTask={openTodo}
          />
        ) : (
          loaded && <p className="card empty-card">Heute steht nichts mehr an.</p>
        )}
      </section>

      <section className="section">
        <div className="section-head">
          <h2 className="section-title">Heute noch zu erledigen</h2>
          <button type="button" className="section-link" onClick={() => openTodo(null)}>
            <PlusIcon className="icon-sm" aria-hidden /> Neu
          </button>
        </div>
        {agenda.today.length > 0 ? (
          <ul className="list">
            {agenda.today.map(({ task, reason }) => (
              <li key={task.id}>
                <TodoRow
                  todo={task}
                  members={members.data}
                  onOpen={openTodo}
                  reason={reason}
                  quickActions={reason === 'missed' || reason === 'overdue'}
                />
              </li>
            ))}
          </ul>
        ) : (
          loaded && <p className="card empty-card">Für heute ist nichts mehr offen.</p>
        )}
      </section>

      {agenda.moreOpen > 0 && (
        <section className="section">
          <div className="section-head">
            <h2 className="section-title">Weitere offene Aufgaben</h2>
            <Link to="/planung/aufgaben" className="section-link">
              Alle {agenda.moreOpen} <CaretRightIcon className="icon-sm" aria-hidden />
            </Link>
          </div>
          {agenda.more.length > 0 && (
            <ul className="list">
              {agenda.more.map((task) => (
                <li key={task.id}>
                  <TodoRow todo={task} members={members.data} onOpen={openTodo} />
                </li>
              ))}
            </ul>
          )}
          {agenda.more.length === 0 && (
            // nur später Eingeplantes übrig: ein Hinweis statt einzelner Zeilen
            <Link to="/planung/aufgaben" className="card more-todos">
              <span>
                {agenda.moreOpen === 1
                  ? '1 Aufgabe für später eingeplant'
                  : `${agenda.moreOpen} Aufgaben für später eingeplant`}
              </span>
              <CaretRightIcon className="icon-sm" aria-hidden />
            </Link>
          )}
        </section>
      )}

      <AiBar context="home" />

      <TodoSheet
        open={taskSheet.open}
        todo={taskSheet.todo}
        // „Neu“ auf der Startseite: für heute eingeplant, ohne Uhrzeit
        defaults={{
          schedule: { plannedDate: localIsoDate(now), startMinute: null, durationMinutes: null },
        }}
        onClose={() => setTaskSheet({ open: false, todo: null })}
      />
      <TodoSheet
        open={eventSheet !== null}
        event={eventSheet}
        onClose={() => setEventSheet(null)}
      />
      <ReminderSheet
        open={reminderSheet !== null}
        reminder={reminderSheet}
        onClose={() => setReminderSheet(null)}
      />
    </main>
  );
}
