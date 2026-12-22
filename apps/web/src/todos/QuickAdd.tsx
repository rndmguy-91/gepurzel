import { useState } from 'react';
import type { TodoInput } from '@gepurzel/shared';
import { Composer } from '../components/Composer';
import { useSaveTodo } from '../data/hooks';

/**
 * Schnell anlegen, genau wie bei der Einkaufsliste: Leiste fest unten, Titel tippen, Enter,
 * weitertippen – die Tastatur bleibt offen. Ohne Voreinstellungen ist die Aufgabe danach
 * nicht eingeplant (im Projekt: dort zugeordnet). Die Seite braucht `has-composer`.
 */
export function QuickAdd({
  defaults,
  placeholder = 'Neue Aufgabe …',
}: {
  defaults?: Partial<TodoInput>;
  placeholder?: string;
}) {
  const save = useSaveTodo();
  const [title, setTitle] = useState('');

  function submit() {
    const value = title.trim();
    if (!value) return;
    // sofort leeren, damit man direkt die nächste Aufgabe tippen kann
    setTitle('');
    save.mutate({ input: { ...defaults, title: value } }, { onError: () => setTitle(value) });
  }

  return (
    <Composer
      value={title}
      onChange={setTitle}
      onSubmit={submit}
      placeholder={placeholder}
      label={placeholder.replace(' …', '')}
    />
  );
}
