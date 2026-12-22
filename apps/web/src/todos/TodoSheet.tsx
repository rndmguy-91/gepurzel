import { useState, type FormEvent } from 'react';
import { CheckCircleIcon, GoogleLogoIcon } from '@phosphor-icons/react';
import {
  calendarEventInputSchema,
  localDateTime,
  localIsoDate,
  MINUTES_PER_DAY,
  reminderCreateSchema,
  type CalendarEventDto,
  todoInputSchema,
  type Member,
  type ReminderDto,
  type ReminderInput,
  type TaskSchedule,
  type TodoDto,
} from '@gepurzel/shared';
import { ReminderBox } from '../components/ReminderBox';
import {
  defaultReminder,
  reminderToInput,
  type ReminderAnchorKind,
} from '../components/ReminderEditor';
import { useMe } from '../auth';
import { Avatar } from '../components/Avatar';
import { FormError } from '../components/FormError';
import { Sheet } from '../components/Sheet';
import { ToggleBox } from '../components/ToggleBox';
import {
  useDeleteEvent,
  useDeleteTodo,
  useEvents,
  useItemReminders,
  useMembers,
  usePatchTodo,
  useProjects,
  useSaveEvent,
  useSaveReminder,
  useSaveTodo,
} from '../data/hooks';
import { addDays, formatShortDate, formatTime, startOfDay } from '../lib/dates';
import { ScheduleBox, slotSummary, type SlotDraft } from './SchedulePicker';
import { EventTasks } from '../calendar/EventTasks';
import { plainLabel } from '../lib/noAutofill';

/**
 * Voreinstellungen für einen neuen Eintrag, je nach Ort: Tag oder Zeitraum aus dem Kalender
 * (als erster Termin),
 * Termin (Checkliste) oder Projekt. `kind: 'event'` (Kalender): nur „Termin“ ist an;
 * `kind: 'reminder'` (Bereich Erinnerungen): nur „Erinnerung“ ist an.
 * Alles bleibt im Dialog änderbar.
 */
export type TodoDefaults = {
  schedule?: TaskSchedule;
  eventId?: string;
  projectId?: string;
  kind?: 'event' | 'task' | 'reminder';
};

/** Dauer eines reinen Termins, wenn kein Ende angegeben ist */
const DEFAULT_EVENT_MINUTES = 60;

/** Erinnerung ohne Termin: an einem festen Tag (aus „1 Tag vorher“ wird der Tag selbst) */
function toFixedDay(r: ReminderInput, day: string): ReminderInput {
  if (r.kind === 'ABSOLUTE') return r;
  return { ...r, kind: 'ABSOLUTE', offsetMinutes: null, offsetDays: null, date: day };
}

/** Ein bestehender Termin als Abschnitt im Kasten „Termin“ (Tag, Beginn, Dauer) */
function eventSlot(event: CalendarEventDto): SlotDraft {
  const start = new Date(event.startsAt);
  const plannedDate = localIsoDate(start);
  if (event.allDay) return { plannedDate, startMinute: null, durationMinutes: null };
  const startMinute = start.getHours() * 60 + start.getMinutes();
  const minutes = Math.round((new Date(event.endsAt).getTime() - start.getTime()) / 60_000);
  // Im Dialog endet ein Termin spätestens um Mitternacht
  const durationMinutes = Math.min(minutes, MINUTES_PER_DAY - startMinute);
  return {
    plannedDate,
    startMinute,
    durationMinutes: durationMinutes > 0 ? durationMinutes : null,
  };
}

const sameSlot = (a: SlotDraft, b: SlotDraft) =>
  a.plannedDate === b.plannedDate &&
  a.startMinute === b.startMinute &&
  a.durationMinutes === b.durationMinutes;

/**
 * Gemeinsamer Dialog für neue Einträge und zum Bearbeiten von Aufgaben und Terminen. Drei Kästen mit
 * Schalter, frei kombinierbar:
 * - nur „Aufgabe“: Aufgabe ohne Planung
 * - „Aufgabe“ + „Termin“: eingeplante Aufgabe, zu jedem ihrer Termine im Kalender, mit Häkchen
 * - nur „Termin“: reine Termine im Kalender, ohne Häkchen (z. B. Arzt, Geburtstag). Sichtbar
 *   sind sie im ganzen Haushalt; zugeordnet sind sie der Person, die sie anlegt.
 * - „Erinnerung“: mit Termin bezogen auf ihn („1 Tag vorher“), sonst an einem festen Tag;
 *   allein eine eigenständige Erinnerung (Text = Titel).
 * Ein bestehender Termin (`event`) öffnet sich in derselben Maske: „Termin“ bleibt an,
 * darunter seine Checkliste. „Aufgabe“ einschalten macht ihn zu einer abhakbaren Aufgabe.
 */
export function TodoSheet({
  open,
  todo,
  event,
  defaults,
  onClose,
}: {
  open: boolean;
  todo?: TodoDto | null;
  event?: CalendarEventDto | null;
  defaults?: TodoDefaults;
  onClose: () => void;
}) {
  // Beim Bearbeiten erst die Erinnerungen laden, damit der Dialog sie vollständig zeigt
  const reminders = useItemReminders(
    todo ? { todoId: open ? todo.id : undefined } : { eventId: open ? event?.id : undefined },
  );
  const editing = Boolean(todo ?? event);
  const ready = !editing || reminders.data !== undefined || reminders.isError;
  return (
    <Sheet
      title={todo ? 'Aufgabe' : event ? 'Termin' : 'Neuer Eintrag'}
      open={open}
      onClose={onClose}
    >
      {open && ready && (
        <TodoForm
          key={todo?.id ?? event?.id ?? 'neu'}
          todo={todo ?? null}
          event={todo ? null : (event ?? null)}
          reminders={reminders.data ?? []}
          defaults={defaults}
          onDone={onClose}
        />
      )}
    </Sheet>
  );
}

function TodoForm({
  todo,
  event,
  reminders,
  defaults,
  onDone,
}: {
  todo: TodoDto | null;
  event: CalendarEventDto | null;
  reminders: ReminderDto[];
  defaults?: TodoDefaults;
  onDone: () => void;
}) {
  const members = useMembers();
  const me = useMe();
  const save = useSaveTodo();
  const saveEvent = useSaveEvent();
  const saveReminder = useSaveReminder();
  const patch = usePatchTodo();
  const projects = useProjects();
  const remove = useDeleteTodo();
  const removeEvent = useDeleteEvent();
  const dayStart = startOfDay(new Date());
  // nur für den Hinweis „Gehört zu …“ (Aufgaben aus der Checkliste eines Termins)
  const events = useEvents(addDays(dayStart, -7), addDays(dayStart, 120));

  const [title, setTitle] = useState(todo?.title ?? event?.title ?? '');
  const initialEventSlot = event ? eventSlot(event) : null;
  const [slots, setSlots] = useState<SlotDraft[]>(() => {
    if (todo) return todo.slots;
    if (initialEventSlot) return [initialEventSlot];
    const first = defaults?.schedule;
    return first?.plannedDate ? [first as SlotDraft] : [];
  });
  // Erinnerungen; die zu einem Termin der Aufgabe kennen ihn über die Position in `slots`
  const [reminderList, setReminderList] = useState<ReminderInput[]>(() => {
    if (defaults?.kind === 'reminder') return [defaultReminder('none', localIsoDate(new Date()))];
    return reminders.map((r) => {
      const index = todo?.slots.findIndex((s) => s.id === r.slotId) ?? -1;
      return { ...reminderToInput(r), slotIndex: index >= 0 ? index : null };
    });
  });
  // Eine bestehende Aufgabe bleibt eine Aufgabe; neu: im Kalender bzw. bei den Erinnerungen
  // zuerst nur „Termin“ bzw. „Erinnerung“
  const [isTask, setIsTask] = useState(
    todo !== null ||
      (event === null && defaults?.kind !== 'event' && defaults?.kind !== 'reminder'),
  );
  const [people, setPeople] = useState<string[]>(todo?.assigneeIds ?? event?.participantIds ?? []);
  const [projectId, setProjectId] = useState(todo?.projectId ?? defaults?.projectId ?? '');
  const [notes, setNotes] = useState(todo?.notes ?? event?.notes ?? '');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [validationError, setValidationError] = useState<Error | null>(null);
  const eventId = todo?.eventId ?? defaults?.eventId ?? null;
  const isEvent = slots.length > 0;
  const today = localIsoDate(new Date());
  // Worauf sich Erinnerungen beziehen: Termine, sonst die Fälligkeit, sonst ein fester Tag
  const anchor: ReminderAnchorKind = isEvent
    ? slots.every((s) => s.startMinute === null)
      ? 'day'
      : 'timed'
    : isTask && todo?.dueDate
      ? 'day'
      : 'none';
  const shownReminders =
    anchor === 'none' ? reminderList.map((r) => toFixedDay(r, today)) : reminderList;
  const remind = shownReminders.length > 0;
  const nothingChosen = !isTask && !isEvent && !remind;
  const project = projects.data?.find((p) => p.id === projectId);

  /** Reine Termine, einer je Termin-Abschnitt: ganztägig oder Zeitraum (ohne Ende eine Stunde) */
  async function submitEvents() {
    const inputs = [];
    for (const [index, slot] of slots.entries()) {
      const allDay = slot.startMinute === null;
      const start = slot.startMinute ?? 0;
      // Bestehender Termin, Zeit nicht geändert: genau so lassen (auch über mehrere Tage)
      const keepTime =
        event !== null && index === 0 && initialEventSlot && sameSlot(slot, initialEventSlot);
      const parsed = calendarEventInputSchema.safeParse({
        title,
        allDay,
        startsAt: keepTime
          ? event.startsAt
          : localDateTime(slot.plannedDate, allDay ? 0 : start).toISOString(),
        endsAt: keepTime
          ? event.endsAt
          : localDateTime(
              slot.plannedDate,
              allDay ? 24 * 60 : start + (slot.durationMinutes ?? DEFAULT_EVENT_MINUTES),
            ).toISOString(),
        // Reiner Termin: der Person zugeordnet, die ihn anlegt (sichtbar ist er für alle);
        // ein bestehender behält Beteiligte und Ort
        participantIds: event ? event.participantIds : me.data ? [me.data.user.id] : [],
        location: event?.location ?? null,
        notes: notes || null,
        // Feste Tage nur beim ersten Termin, sonst entstünden sie mehrfach
        reminders: shownReminders
          .filter((r) =>
            r.kind === 'ABSOLUTE'
              ? index === 0
              : r.slotIndex === null || r.slotIndex === undefined || r.slotIndex === index,
          )
          .map(({ slotIndex: _slotIndex, ...r }) => r),
      });
      if (!parsed.success) {
        setValidationError(new Error(parsed.error.issues[0]?.message));
        return;
      }
      inputs.push(parsed.data);
    }
    setValidationError(null);
    try {
      for (const [index, input] of inputs.entries()) {
        await saveEvent.mutateAsync({ id: index === 0 ? event?.id : undefined, input });
      }
      onDone();
    } catch {
      // Fehler zeigt FormError über saveEvent.error
    }
  }

  /** Nur „Erinnerung“: eigenständige Erinnerungen, Text sonst der Titel */
  async function submitReminders() {
    const inputs = [];
    for (const r of shownReminders) {
      const parsed = reminderCreateSchema.safeParse({
        ...r,
        id: undefined,
        slotIndex: undefined,
        text: r.text?.trim() || title.trim() || null,
      });
      if (!parsed.success) {
        setValidationError(new Error(parsed.error.issues[0]?.message));
        return;
      }
      inputs.push(parsed.data);
    }
    setValidationError(null);
    try {
      for (const input of inputs) await saveReminder.mutateAsync({ input });
      onDone();
    } catch {
      // Fehler zeigt FormError über saveReminder.error
    }
  }

  /** Erinnerungen der Aufgabe: „Für jeden Termin“ wird je Termin eine eigene */
  function taskReminders() {
    // Aus einem Termin wird eine Aufgabe: seine Erinnerungen werden neu angelegt
    const list = event ? shownReminders.map((r) => ({ ...r, id: undefined })) : shownReminders;
    return list.flatMap((r) => {
      if (r.kind === 'ABSOLUTE' || !isEvent) return [{ ...r, slotIndex: null }];
      if (r.slotIndex !== null && r.slotIndex !== undefined && r.slotIndex < slots.length) {
        return [r];
      }
      return slots.map((_, i) => ({ ...r, id: i === 0 ? r.id : undefined, slotIndex: i }));
    });
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (nothingChosen) return;
    if (!isTask) {
      void (isEvent ? submitEvents() : submitReminders());
      return;
    }
    const parsed = todoInputSchema.safeParse({
      title,
      slots,
      reminders: taskReminders(),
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
    save.mutate(
      { id: todo?.id, input: parsed.data },
      {
        // Termin → Aufgabe: die Aufgabe trägt jetzt die Termine, der alte Termin entfällt
        onSuccess: () => (event ? removeEvent.mutate(event.id, { onSuccess: onDone }) : onDone()),
      },
    );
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
          data-autofocus={(!todo && !event) || undefined}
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
      <ScheduleBox slots={slots} onChange={setSlots} locked={event !== null} />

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

      {/* Erinnerung: zum Termin, zur Fälligkeit oder an einem festen Tag – oder für sich */}
      <ReminderBox
        value={shownReminders}
        onChange={setReminderList}
        anchor={anchor}
        defaultDate={slots[0]?.plannedDate ?? todo?.dueDate ?? today}
        slotLabels={slots.map((slot, i) => `Termin ${i + 1} (${slotSummary(slot)})`)}
      />

      <label className="field">
        <span>{plainLabel('Notiz')}</span>
        <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} />
      </label>

      <FormError
        error={
          validationError ??
          save.error ??
          saveEvent.error ??
          saveReminder.error ??
          patch.error ??
          remove.error ??
          removeEvent.error
        }
      />
      {nothingChosen && (
        <small className="field-hint">
          Schalte „Termin“, „Aufgabe“ oder „Erinnerung“ ein – oder mehrere.
        </small>
      )}
      <button
        className="button block"
        type="submit"
        disabled={nothingChosen || save.isPending || saveEvent.isPending || saveReminder.isPending}
      >
        {todo || event ? 'Speichern' : 'Hinzufügen'}
      </button>
      {event && (
        <button
          className={confirmDelete ? 'button danger block' : 'button secondary block'}
          type="button"
          disabled={removeEvent.isPending}
          onClick={() =>
            confirmDelete
              ? removeEvent.mutate(event.id, { onSuccess: onDone })
              : setConfirmDelete(true)
          }
        >
          {confirmDelete ? 'Wirklich löschen?' : 'Termin löschen'}
        </button>
      )}
      {event?.source === 'google' && (
        <p className="hint">
          <GoogleLogoIcon className="icon-sm" aria-hidden />
          Mit Google Kalender verbunden. Änderungen werden dort übernommen.
        </p>
      )}
      {/* Checkliste des Termins: eigene Aufgaben dazu, z. B. „Tisch decken“ */}
      {event && !isTask && <EventTasks eventId={event.id} />}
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
