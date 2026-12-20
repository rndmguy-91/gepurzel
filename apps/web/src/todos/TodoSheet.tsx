import { useState, type FormEvent } from 'react';
import {
  todoColorLabels,
  todoColors,
  todoInputSchema,
  type TodoColor,
  type TodoDto,
} from '@gepurzel/shared';
import { FormError } from '../components/FormError';
import { Sheet } from '../components/Sheet';
import { useDeleteTodo, useMembers, useSaveTodo } from '../data/hooks';
import { addDays, toIsoDate } from '../lib/dates';

/** Neues To-do anlegen oder bestehendes bearbeiten. */
export function TodoSheet({
  open,
  todo,
  defaultDate,
  onClose,
}: {
  open: boolean;
  todo?: TodoDto | null;
  defaultDate?: string | null;
  onClose: () => void;
}) {
  return (
    <Sheet title={todo ? 'To-do bearbeiten' : 'Neues To-do'} open={open} onClose={onClose}>
      <TodoForm
        key={todo?.id ?? 'neu'}
        todo={todo ?? null}
        defaultDate={defaultDate}
        onDone={onClose}
      />
    </Sheet>
  );
}

function TodoForm({
  todo,
  defaultDate,
  onDone,
}: {
  todo: TodoDto | null;
  defaultDate?: string | null;
  onDone: () => void;
}) {
  const members = useMembers();
  const save = useSaveTodo();
  const remove = useDeleteTodo();
  const [title, setTitle] = useState(todo?.title ?? '');
  const [dueDate, setDueDate] = useState<string>(
    todo?.dueDate ?? defaultDate ?? toIsoDate(new Date()),
  );
  const [assigneeId, setAssigneeId] = useState(todo?.assigneeId ?? '');
  const [reminder, setReminder] = useState(todo?.kind === 'REMINDER');
  const [color, setColor] = useState<TodoColor | null>(todo?.color ?? null);
  const [notes, setNotes] = useState(todo?.notes ?? '');
  const [validationError, setValidationError] = useState<Error | null>(null);

  const today = toIsoDate(new Date());
  const tomorrow = toIsoDate(addDays(new Date(), 1));

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    const parsed = todoInputSchema.safeParse({
      title,
      dueDate: dueDate || null,
      assigneeId: assigneeId || null,
      kind: reminder ? 'REMINDER' : 'TASK',
      color: reminder ? color : null,
      notes: notes || null,
    });
    if (!parsed.success) {
      setValidationError(new Error(parsed.error.issues[0]?.message));
      return;
    }
    setValidationError(null);
    save.mutate({ id: todo?.id, input: parsed.data }, { onSuccess: onDone });
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      <label className="field">
        <span>Was ist zu tun?</span>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          data-autofocus={!todo || undefined}
          required
        />
      </label>

      <div className="field">
        <span>Wann?</span>
        <div className="chips" role="group" aria-label="Datum schnell wählen">
          {[
            { label: 'Heute', value: today },
            { label: 'Morgen', value: tomorrow },
            { label: 'Ohne Datum', value: '' },
          ].map((option) => (
            <button
              key={option.label}
              type="button"
              className={dueDate === option.value ? 'chip selected' : 'chip'}
              aria-pressed={dueDate === option.value}
              onClick={() => setDueDate(option.value)}
            >
              {option.label}
            </button>
          ))}
        </div>
        <input
          type="date"
          value={dueDate}
          onChange={(e) => setDueDate(e.target.value)}
          aria-label="Datum"
        />
      </div>

      <label className="field">
        <span>Für wen?</span>
        <select value={assigneeId} onChange={(e) => setAssigneeId(e.target.value)}>
          <option value="">Alle</option>
          {members.data?.map((m) => (
            <option key={m.id} value={m.id}>
              {m.displayName}
            </option>
          ))}
        </select>
      </label>

      <label className="toggle-row">
        <input type="checkbox" checked={reminder} onChange={(e) => setReminder(e.target.checked)} />
        <span>
          Wichtige Erinnerung
          <small>Steht auf Home ganz oben, z. B. „Gelbe Tonne rausstellen“</small>
        </span>
      </label>

      {reminder && (
        <div className="field">
          <span>Farbe</span>
          <div className="swatches" role="radiogroup" aria-label="Farbe">
            <button
              type="button"
              role="radio"
              aria-checked={color === null}
              aria-label="Keine Farbe"
              className="swatch"
              data-color="none"
              onClick={() => setColor(null)}
            />
            {todoColors.map((c) => (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={color === c}
                aria-label={todoColorLabels[c]}
                title={todoColorLabels[c]}
                className="swatch"
                data-color={c}
                onClick={() => setColor(c)}
              />
            ))}
          </div>
        </div>
      )}

      <label className="field">
        <span>Notiz</span>
        <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} />
      </label>

      <FormError error={validationError ?? save.error ?? remove.error} />
      <button className="button block" type="submit" disabled={save.isPending}>
        {todo ? 'Speichern' : 'Hinzufügen'}
      </button>
      {todo && (
        <button
          className="button secondary block"
          type="button"
          disabled={remove.isPending}
          onClick={() => remove.mutate(todo.id, { onSuccess: onDone })}
        >
          Löschen
        </button>
      )}
    </form>
  );
}
