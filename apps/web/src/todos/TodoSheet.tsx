import { useState, type FormEvent } from 'react';
import { CheckCircleIcon } from '@phosphor-icons/react';
import {
  calendarEventInputSchema,
  localDateTime,
  todoInputSchema,
  type Member,
  type TaskSchedule,
  type TaskSlot,
  type TodoDto,
} from '@gepurzel/shared';
import { useMe } from '../auth';
import { Avatar } from '../components/Avatar';
import { FormError } from '../components/FormError';
import { Sheet } from '../components/Sheet';
import { ToggleBox } from '../components/ToggleBox';
import {
  useDeleteTodo,
  useEvents,
  useMembers,
  usePatchTodo,
  useProjects,
  useSaveEvent,
  useSaveTodo,
} from '../data/hooks';
import { addDays, formatShortDate, formatTime, startOfDay } from '../lib/dates';
import { ScheduleBox } from './SchedulePicker';
import { plainLabel } from '../lib/noAutofill';

/**
 * Voreinstellungen für einen neuen Eintrag, je nach Ort: Tag oder Zeitraum aus dem Kalender
 * (als erster Termin),
 * Termin (Checkliste) oder Projekt. `kind: 'event'` (Kalender): nur „Termin“ ist an.
 * Alles bleibt im Dialog änderbar.
 */
export type TodoDefaults = {
  schedule?: TaskSchedule;
  eventId?: string;
  projectId?: string;
  kind?: 'event' | 'task';
};

/** Dauer eines reinen Termins, wenn kein Ende angegeben ist */
const DEFAULT_EVENT_MINUTES = 60;

/**
 * Gemeinsamer Dialog für neue Einträge und zum Bearbeiten von Aufgaben. Zwei Kästen mit
 * Schalter, beide frei kombinierbar:
 * - nur „Aufgabe“: Aufgabe ohne Planung
 * - „Aufgabe“ + „Termin“: eingeplante Aufgabe, zu jedem ihrer Termine im Kalender, mit Häkchen
 * - nur „Termin“: reine Termine im Kalender, ohne Häkchen (z. B. Arzt, Geburtstag). Sichtbar
 *   sind sie im ganzen Haushalt; zugeordnet sind sie der Person, die sie anlegt.
 */
export function TodoSheet({
  open,
  todo,
  defaults,
  onClose,
}: {
  open: boolean;
  todo?: TodoDto | null;
  defaults?: TodoDefaults;
  onClose: () => void;
}) {
  return (
    <Sheet title={todo ? 'Aufgabe' : 'Neuer Eintrag'} open={open} onClose={onClose}>
      {open && (
        <TodoForm
          key={todo?.id ?? 'neu'}
          todo={todo ?? null}
          defaults={defaults}
          onDone={onClose}
        />
      )}
    </Sheet>
  );
}

function TodoForm({
  todo,
  defaults,
  onDone,
}: {
  todo: TodoDto | null;
  defaults?: TodoDefaults;
  onDone: () => void;
}) {
  const members = useMembers();
  const me = useMe();
  const save = useSaveTodo();
  const saveEvent = useSaveEvent();
  const patch = usePatchTodo();
  const projects = useProjects();
  const remove = useDeleteTodo();
  const today = startOfDay(new Date());
  // nur für den Hinweis „Gehört zu …“ (Aufgaben aus der Checkliste eines Termins)
  const events = useEvents(addDays(today, -7), addDays(today, 120));

  const [title, setTitle] = useState(todo?.title ?? '');
  const [slots, setSlots] = useState<TaskSlot[]>(() => {
    if (todo) return todo.slots;
    const first = defaults?.schedule;
    return first?.plannedDate ? [first as TaskSlot] : [];
  });
  // Eine bestehende Aufgabe bleibt eine Aufgabe; neu: im Kalender zuerst nur „Termin“
  const [isTask, setIsTask] = useState(todo !== null || defaults?.kind !== 'event');
  const [people, setPeople] = useState<string[]>(todo?.assigneeIds ?? []);
  const [projectId, setProjectId] = useState(todo?.projectId ?? defaults?.projectId ?? '');
  const [notes, setNotes] = useState(todo?.notes ?? '');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [validationError, setValidationError] = useState<Error | null>(null);
  const eventId = todo?.eventId ?? defaults?.eventId ?? null;
  const isEvent = slots.length > 0;
  const nothingChosen = !isTask && !isEvent;
  const project = projects.data?.find((p) => p.id === projectId);

  /** Reine Termine, einer je Termin-Abschnitt: ganztägig oder Zeitraum (ohne Ende eine Stunde) */
  async function submitEvents() {
    const inputs = [];
    for (const slot of slots) {
      const allDay = slot.startMinute === null;
      const start = slot.startMinute ?? 0;
      const parsed = calendarEventInputSchema.safeParse({
        title,
        allDay,
        startsAt: localDateTime(slot.plannedDate, allDay ? 0 : start).toISOString(),
        endsAt: localDateTime(
          slot.plannedDate,
          allDay ? 24 * 60 : start + (slot.durationMinutes ?? DEFAULT_EVENT_MINUTES),
        ).toISOString(),
        // Reiner Termin: der Person zugeordnet, die ihn anlegt (sichtbar ist er für alle)
        participantIds: me.data ? [me.data.user.id] : [],
        notes: notes || null,
      });
      if (!parsed.success) {
        setValidationError(new Error(parsed.error.issues[0]?.message));
        return;
      }
      inputs.push(parsed.data);
    }
    setValidationError(null);
    try {
      for (const input of inputs) await saveEvent.mutateAsync({ input });
      onDone();
    } catch {
      // Fehler zeigt FormError über saveEvent.error
    }
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (nothingChosen) return;
    if (!isTask) {
      void submitEvents();
      return;
    }
    const parsed = todoInputSchema.safeParse({
      title,
      slots,
      assigneeIds: people,
      projectId: projectId || null,
      notes: notes || null,
      // Was der Dialog nicht (mehr) zeigt, bleibt beim Bearbeiten unverändert
      dueDate: todo?.dueDate ?? null,
      eventId,
      kind: todo?.kind ?? 'TASK',
      color: todo?.color ?? null,
    });
    if (!parsed.success) {
      setValidationError(new Error(parsed.error.issues[0]?.message));
      return;
    }
    setValidationError(null);
    save.mutate({ id: todo?.id, input: parsed.data }, { onSuccess: onDone });
  }

  const doneBy = members.data?.find((m) => m.id === todo?.doneById);
  const linkedEvent = events.data?.find((e) => e.id === eventId);

  return (
    <form onSubmit={onSubmit} noValidate autoComplete="off" className="todo-form">
      <label className="field">
        <span>{plainLabel('Titel')}</span>
        <input
          autoComplete="off"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          data-autofocus={!todo || undefined}
          enterKeyHint="done"
          required
        />
      </label>

      {todo?.done && (
        <p className="hint">
          <CheckCircleIcon className="icon-sm" weight="fill" aria-hidden />
          Erledigt
          {doneBy ? ` von ${doneBy.displayName}` : ''}
          {todo.doneAt
            ? ` am ${formatShortDate.format(new Date(todo.doneAt))}, ${formatTime.format(new Date(todo.doneAt))}`
            : ''}
        </p>
      )}

      {/* Termin: wann. Ohne „Aufgabe“ wird daraus ein reiner Termin */}
      <ScheduleBox slots={slots} onChange={setSlots} />

      {/* Aufgabe: abhakbar, für wen, Projekt. Mit Termin steht sie zur Zeit im Kalender */}
      <ToggleBox
        title="Aufgabe"
        summary={[peopleSummary(people, members.data), project?.name].filter(Boolean).join(' · ')}
        on={isTask}
        onToggle={setIsTask}
        locked={todo !== null}
      >
        <PeopleChips label="Für wen?" members={members.data} value={people} onChange={setPeople} />
        <label className="field">
          <span>Projekt</span>
          <select value={projectId} onChange={(e) => setProjectId(e.target.value)}>
            <option value="">Kein Projekt</option>
            {projects.data
              ?.filter((p) => !p.archived || p.id === projectId)
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
          </select>
        </label>
      </ToggleBox>

      <label className="field">
        <span>{plainLabel('Notiz')}</span>
        <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} />
      </label>

      <FormError
        error={validationError ?? save.error ?? saveEvent.error ?? patch.error ?? remove.error}
      />
      {nothingChosen && (
        <small className="field-hint">Schalte „Termin“, „Aufgabe“ oder beides ein.</small>
      )}
      <button
        className="button block"
        type="submit"
        disabled={nothingChosen || save.isPending || saveEvent.isPending}
      >
        {todo ? 'Speichern' : 'Hinzufügen'}
      </button>
      {todo && (
        <>
          <button
            className="button secondary block"
            type="button"
            disabled={patch.isPending}
            onClick={() =>
              patch.mutate({ id: todo.id, patch: { done: !todo.done } }, { onSuccess: onDone })
            }
          >
            {todo.done ? 'Wieder öffnen' : 'Als erledigt markieren'}
          </button>
          {/* Löschen entfernt die Aufgabe ganz, anders als „Termin“ ausschalten: darum nachfragen */}
          <button
            className={confirmDelete ? 'button danger block' : 'button secondary block'}
            type="button"
            disabled={remove.isPending}
            onClick={() =>
              confirmDelete ? remove.mutate(todo.id, { onSuccess: onDone }) : setConfirmDelete(true)
            }
          >
            {confirmDelete ? 'Wirklich endgültig löschen?' : 'Aufgabe löschen'}
          </button>
        </>
      )}
      {linkedEvent && (
        <small className="field-hint">
          Gehört zu „{linkedEvent.title}“ am{' '}
          {formatShortDate.format(new Date(linkedEvent.startsAt))}
        </small>
      )}
    </form>
  );
}

/** „Alle“ oder Namen, z. B. „Christoph, Jannik“ */
function peopleSummary(ids: string[], members: Member[] | undefined) {
  if (ids.length === 0) return 'Für alle';
  return (members ?? [])
    .filter((m) => ids.includes(m.id))
    .map((m) => m.displayName)
    .join(', ');
}

function PeopleChips({
  label,
  members,
  value,
  onChange,
}: {
  label: string;
  members: Member[] | undefined;
  value: string[];
  onChange: (ids: string[]) => void;
}) {
  const toggle = (id: string) =>
    onChange(value.includes(id) ? value.filter((i) => i !== id) : [...value, id]);
  return (
    <div className="field">
      <span>{label}</span>
      <div className="chips" role="group" aria-label={label}>
        <button
          type="button"
          className={value.length === 0 ? 'chip selected' : 'chip'}
          aria-pressed={value.length === 0}
          onClick={() => onChange([])}
        >
          Alle
        </button>
        {members?.map((m) => (
          <button
            key={m.id}
            type="button"
            className={value.includes(m.id) ? 'chip selected' : 'chip'}
            aria-pressed={value.includes(m.id)}
            onClick={() => toggle(m.id)}
          >
            <Avatar name={m.displayName} emoji={m.emoji} size="xs" />
            {m.displayName}
          </button>
        ))}
      </div>
    </div>
  );
}
