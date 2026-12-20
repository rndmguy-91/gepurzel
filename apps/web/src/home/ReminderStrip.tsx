import { BellRingingIcon, CheckIcon } from '@phosphor-icons/react';
import type { Member, TodoDto } from '@gepurzel/shared';
import { useToggleTodo } from '../data/hooks';
import { fromIsoDate, relativeDayLabel, toIsoDate } from '../lib/dates';

/**
 * Wichtige Erinnerungen für heute als farbige Karten, waagerecht scrollbar.
 * Die Farbe trägt Information, z. B. welche Mülltonne rausgestellt wird.
 */
export function ReminderStrip({
  reminders,
  members,
  onOpen,
}: {
  reminders: TodoDto[];
  members?: Member[];
  onOpen: (todo: TodoDto) => void;
}) {
  const toggle = useToggleTodo();
  if (reminders.length === 0) return null;
  const today = toIsoDate(new Date());

  return (
    <section className="reminder-strip" aria-label="Wichtige Erinnerungen">
      {reminders.map((todo) => {
        const assignee = members?.find((m) => m.id === todo.assigneeId);
        const overdue = todo.dueDate !== null && todo.dueDate < today;
        return (
          <article key={todo.id} className="reminder-card" data-color={todo.color ?? 'none'}>
            <button type="button" className="reminder-body" onClick={() => onOpen(todo)}>
              <BellRingingIcon className="icon-sm" weight="fill" aria-hidden />
              <strong>{todo.title}</strong>
              <small>
                {[
                  overdue && todo.dueDate
                    ? `seit ${relativeDayLabel(fromIsoDate(todo.dueDate))}`
                    : 'Heute',
                  assignee?.displayName,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </small>
            </button>
            <button
              type="button"
              className="reminder-done"
              aria-label={`${todo.title} erledigt`}
              onClick={() => toggle.mutate({ id: todo.id, done: true })}
            >
              <CheckIcon className="icon-sm" weight="bold" aria-hidden />
            </button>
          </article>
        );
      })}
    </section>
  );
}
