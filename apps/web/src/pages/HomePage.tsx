import { useState } from 'react';
import { PlusIcon } from '@phosphor-icons/react';
import type { Me, TodoDto } from '@gepurzel/shared';
import { AiBar } from '../components/AiBar';
import { PageHeader } from '../components/PageHeader';
import { useEvents, useMembers, useTodoSuggestions, useTodos } from '../data/hooks';
import { ReminderStrip } from '../home/ReminderStrip';
import { TodayEvents } from '../home/TodayEvents';
import { addDays, startOfDay, toIsoDate } from '../lib/dates';
import { TodoRow } from '../todos/TodoRow';
import { TodoSheet } from '../todos/TodoSheet';

/** Unter dieser Zahl offener To-dos für heute schlägt Home weitere vor. */
const SUGGEST_BELOW = 3;

function greeting(date = new Date()): string {
  const hour = date.getHours();
  if (hour < 11) return 'Guten Morgen';
  if (hour < 18) return 'Hallo';
  return 'Guten Abend';
}

export function HomePage({ me }: { me: Me }) {
  const today = startOfDay(new Date());
  const todayIso = toIsoDate(today);
  const members = useMembers();
  const events = useEvents(today, addDays(today, 1));
  const todos = useTodos();
  const [sheet, setSheet] = useState<{ open: boolean; todo: TodoDto | null }>({
    open: false,
    todo: null,
  });
  const openTodo = (todo: TodoDto | null) => setSheet({ open: true, todo });

  const all = todos.data ?? [];
  const dueToday = (t: TodoDto) => t.dueDate !== null && t.dueDate <= todayIso;
  const reminders = all.filter((t) => t.kind === 'REMINDER' && !t.done && dueToday(t));
  const todayTodos = all.filter(
    (t) =>
      t.kind === 'TASK' &&
      ((!t.done && dueToday(t)) || (t.done && t.doneAt?.slice(0, 10) === todayIso)),
  );
  const openCount = todayTodos.filter((t) => !t.done).length;
  const suggestions = useTodoSuggestions(todayIso, todos.isSuccess && openCount < SUGGEST_BELOW);

  return (
    <main className="page has-floating-ai">
      <PageHeader
        title={`${greeting()}, ${me.user.displayName}`}
        subtitle={today.toLocaleDateString('de-DE', {
          weekday: 'long',
          day: 'numeric',
          month: 'long',
        })}
      />

      <ReminderStrip reminders={reminders} members={members.data} onOpen={openTodo} />

      {members.data && <TodayEvents me={me} members={members.data} events={events.data ?? []} />}

      <section className="section">
        <div className="section-head">
          <h2 className="section-title">To-dos heute</h2>
          <button type="button" className="section-link" onClick={() => openTodo(null)}>
            <PlusIcon className="icon-sm" aria-hidden /> Neu
          </button>
        </div>
        {todayTodos.length > 0 ? (
          <ul className="list">
            {todayTodos.map((todo) => (
              <li key={todo.id}>
                <TodoRow todo={todo} members={members.data} onOpen={openTodo} />
              </li>
            ))}
          </ul>
        ) : (
          todos.isSuccess && <p className="muted">Für heute ist nichts geplant.</p>
        )}
      </section>

      {openCount < SUGGEST_BELOW && (suggestions.data?.length ?? 0) > 0 && (
        <section className="section">
          <h2 className="section-title">Vorschläge</h2>
          <ul className="list">
            {suggestions.data?.map(({ todo, reason }) => (
              <li key={todo.id}>
                <TodoRow todo={todo} members={members.data} onOpen={openTodo} hint={reason} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <AiBar context="home" />

      <TodoSheet
        open={sheet.open}
        todo={sheet.todo}
        defaultDate={todayIso}
        onClose={() => setSheet({ open: false, todo: null })}
      />
    </main>
  );
}
