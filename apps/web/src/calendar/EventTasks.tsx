import { useState } from 'react';
import type { TodoDto } from '@gepurzel/shared';
import { Composer } from '../components/Composer';
import { useEventTodos, useMembers, useSaveTodo } from '../data/hooks';
import { TodoRow } from '../todos/TodoRow';
import { TodoSheet } from '../todos/TodoSheet';

/**
 * Checkliste der Aufgaben, die zu einem Termin gehören (z. B. Weihnachtsessen: Einkaufen,
 * Tisch decken …). Jede ist eine eigenständige Aufgabe: eigene Planung, eigene Personen,
 * eigenes Erledigt. Die Zeit des Termins wird bewusst nicht übernommen.
 */
export function EventTasks({ eventId }: { eventId: string }) {
  const todos = useEventTodos(eventId);
  const members = useMembers();
  const save = useSaveTodo();
  const [title, setTitle] = useState('');
  const [open, setOpen] = useState<TodoDto | null>(null);
  const all = todos.data ?? [];
  const doneCount = all.filter((t) => t.done).length;

  // Steht im Termin-Formular: Enter speichert nur die Aufgabe, nicht den Termin
  function onAdd() {
    const value = title.trim();
    if (!value) return;
    setTitle('');
    save.mutate({ input: { title: value, eventId } }, { onError: () => setTitle(value) });
  }

  return (
    <div className="field event-tasks">
      <span>
        Aufgaben zum Termin
        {all.length > 0 && ` · ${doneCount}/${all.length} erledigt`}
      </span>
      {all.length > 0 && (
        <ul className="list">
          {all.map((todo) => (
            <li key={todo.id}>
              <TodoRow todo={todo} members={members.data} onOpen={setOpen} />
            </li>
          ))}
        </ul>
      )}
      <Composer
        inline
        value={title}
        onChange={setTitle}
        onSubmit={onAdd}
        placeholder="Aufgabe hinzufügen …"
        label="Aufgabe zum Termin hinzufügen"
      />
      {open && <TodoSheet open todo={open} onClose={() => setOpen(null)} />}
    </div>
  );
}
