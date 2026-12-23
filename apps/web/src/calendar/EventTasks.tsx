import { useState } from 'react';
import { createPortal } from 'react-dom';
import type { TodoDto } from '@gepurzel/shared';
import { Composer } from '../components/Composer';
import { FormGroup, ListGroup } from '../components/List';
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
    <>
      <FormGroup
        label={`Aufgaben zum Termin${all.length > 0 ? ` · ${doneCount}/${all.length} erledigt` : ''}`}
      >
        {all.length > 0 && (
          <ListGroup as="ul">
            {all.map((todo) => (
              <li key={todo.id}>
                <TodoRow todo={todo} members={members.data} onOpen={setOpen} />
              </li>
            ))}
          </ListGroup>
        )}
        <Composer
          inline
          value={title}
          onChange={setTitle}
          onSubmit={onAdd}
          placeholder="Aufgabe hinzufügen …"
          label="Aufgabe zum Termin hinzufügen"
        />
      </FormGroup>
      {/* Außerhalb des Termin-Formulars: ein Formular im Formular lüde beim Speichern die Seite neu */}
      {open &&
        createPortal(<TodoSheet open todo={open} onClose={() => setOpen(null)} />, document.body)}
    </>
  );
}
