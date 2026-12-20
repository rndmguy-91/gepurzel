import { useState } from 'react';
import { ListChecksIcon } from '@phosphor-icons/react';
import type { TodoDto } from '@gepurzel/shared';
import { AddButton } from '../components/AddButton';
import { EmptyState } from '../components/EmptyState';
import { PageHeader } from '../components/PageHeader';
import { useMembers, useTodos } from '../data/hooks';
import { toIsoDate } from '../lib/dates';
import { TodoRow } from '../todos/TodoRow';
import { TodoSheet } from '../todos/TodoSheet';

type Group = { title: string; todos: TodoDto[] };

function groupTodos(todos: TodoDto[]): Group[] {
  const today = toIsoDate(new Date());
  const open = todos.filter((t) => !t.done);
  return [
    { title: 'Heute', todos: open.filter((t) => t.dueDate !== null && t.dueDate <= today) },
    { title: 'Demnächst', todos: open.filter((t) => t.dueDate !== null && t.dueDate > today) },
    { title: 'Irgendwann', todos: open.filter((t) => t.dueDate === null) },
    {
      title: 'Erledigt',
      todos: todos
        .filter((t) => t.done)
        .sort((a, b) => (b.doneAt ?? '').localeCompare(a.doneAt ?? '')),
    },
  ].filter((g) => g.todos.length > 0);
}

export function TodosPage() {
  const todos = useTodos();
  const members = useMembers();
  const [sheet, setSheet] = useState<{ open: boolean; todo: TodoDto | null }>({
    open: false,
    todo: null,
  });
  const groups = groupTodos(todos.data ?? []);

  return (
    <main className="page">
      <PageHeader
        title="To-dos"
        action={
          <AddButton label="Neues To-do" onClick={() => setSheet({ open: true, todo: null })} />
        }
      />

      {todos.isSuccess && groups.length === 0 && (
        <EmptyState icon={ListChecksIcon} title="Noch keine To-dos">
          Lege mit dem Plus oben rechts eure erste Aufgabe an.
        </EmptyState>
      )}

      {groups.map((group) => (
        <section key={group.title} className="section">
          <h2 className="section-title">{group.title}</h2>
          <ul className="list">
            {group.todos.map((todo) => (
              <li key={todo.id}>
                <TodoRow
                  todo={todo}
                  members={members.data}
                  onOpen={(t) => setSheet({ open: true, todo: t })}
                />
              </li>
            ))}
          </ul>
        </section>
      ))}

      <TodoSheet
        open={sheet.open}
        todo={sheet.todo}
        onClose={() => setSheet({ open: false, todo: null })}
      />
    </main>
  );
}
