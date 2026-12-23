import { useState } from 'react';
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
import { ListGroup, ListRow } from '../components/List';
import { PageHeader } from '../components/PageHeader';
import { TonightSection } from '../meals/TonightSection';
import { Section, SectionAction } from '../components/Section';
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

/** Nichts zu tun: eine ruhige Zeile; solange geladen wird, eine leere in gleicher Höhe */
function QuietRow({ loaded, children }: { loaded: boolean; children: string }) {
  return (
    <ListGroup aria-busy={!loaded}>
      <ListRow className="quiet" label={loaded ? children : 'Lädt …'} />
    </ListGroup>
  );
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
    <main className="page">
      <PageHeader
        title={`${greeting(now)}, ${me.user.displayName}`}
        subtitle={today.toLocaleDateString('de-DE', {
          weekday: 'long',
          day: 'numeric',
          month: 'long',
        })}
      />

      <ReminderStrip reminders={active} now={now} onOpen={openReminder} />

      <TonightSection now={now} />

      <Section
        title="Tagesablauf"
        action={<SectionAction to="/planung/kalender?modus=geteilt">Kalender</SectionAction>}
      >
        {agenda.timeline.length > 0 ? (
          <Timeline
            items={agenda.timeline}
            members={members.data}
            events={events.data ?? []}
            onOpenEvent={setEventSheet}
            onOpenTask={openTodo}
          />
        ) : (
          <QuietRow loaded={loaded}>Heute steht nichts mehr an.</QuietRow>
        )}
      </Section>

      <Section
        title="Heute zu erledigen"
        action={<SectionAction onClick={() => openTodo(null)}>Neu</SectionAction>}
      >
        {agenda.today.length > 0 ? (
          <ListGroup as="ul">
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
          </ListGroup>
        ) : (
          <QuietRow loaded={loaded}>Für heute ist nichts mehr offen.</QuietRow>
        )}
      </Section>

      {agenda.moreOpen > 0 && (
        <Section
          title="Weitere Aufgaben"
          action={<SectionAction to="/planung/aufgaben">Alle {agenda.moreOpen}</SectionAction>}
        >
          {agenda.more.length > 0 ? (
            <ListGroup as="ul">
              {agenda.more.map((task) => (
                <li key={task.id}>
                  <TodoRow todo={task} members={members.data} onOpen={openTodo} />
                </li>
              ))}
            </ListGroup>
          ) : (
            // nur später Eingeplantes übrig: ein Hinweis statt einzelner Zeilen
            <ListGroup>
              <ListRow
                to="/planung/aufgaben"
                label={
                  agenda.moreOpen === 1
                    ? '1 Aufgabe für später eingeplant'
                    : `${agenda.moreOpen} Aufgaben für später eingeplant`
                }
              />
            </ListGroup>
          )}
        </Section>
      )}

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
