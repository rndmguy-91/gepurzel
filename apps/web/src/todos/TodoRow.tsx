import { SparkleIcon } from '@phosphor-icons/react';
import type { Member, TodoDto } from '@gepurzel/shared';
import { Checkbox } from '../components/Checkbox';
import { useToggleTodo } from '../data/hooks';
import { fromIsoDate, relativeDayLabel, toIsoDate } from '../lib/dates';

export function TodoRow({
  todo,
  members,
  onOpen,
  hint,
}: {
  todo: TodoDto;
  members?: Member[];
  onOpen: (todo: TodoDto) => void;
  /** Zusätzliche Erklärung, z. B. warum etwas vorgeschlagen wird */
  hint?: string;
}) {
  const toggle = useToggleTodo();
  const assignee = members?.find((m) => m.id === todo.assigneeId);
  const overdue = !todo.done && todo.dueDate !== null && todo.dueDate < toIsoDate(new Date());
  const meta = [
    hint,
    todo.dueDate ? relativeDayLabel(fromIsoDate(todo.dueDate)) : null,
    assignee?.displayName,
  ].filter(Boolean);

  return (
    <div className={todo.done ? 'list-row todo-row done' : 'list-row todo-row'}>
      <Checkbox
        checked={todo.done}
        label={todo.done ? `${todo.title} wieder öffnen` : `${todo.title} erledigt`}
        onChange={(done) => toggle.mutate({ id: todo.id, done })}
      />
      <button type="button" className="list-row-text todo-open" onClick={() => onOpen(todo)}>
        <span className="todo-title">
          {todo.kind === 'REMINDER' && (
            <span className="color-dot" data-color={todo.color ?? 'none'} aria-label="Erinnerung" />
          )}
          {todo.title}
          {todo.source === 'AI' && <SparkleIcon className="icon-sm" aria-label="Von der KI" />}
        </span>
        {meta.length > 0 && (
          <small className={overdue ? 'overdue' : undefined}>{meta.join(' · ')}</small>
        )}
      </button>
    </div>
  );
}
