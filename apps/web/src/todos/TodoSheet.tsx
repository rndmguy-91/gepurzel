import { useState, type FormEvent } from 'react';
import {
  ArrowCounterClockwiseIcon,
  BellIcon,
  CheckCircleIcon,
  CheckIcon,
  FolderIcon,
  GoogleLogoIcon,
  UsersIcon,
} from '@phosphor-icons/react';
import {
  eventEntrySchema,
  localIsoDate,
  reminderCreateSchema,
  todoInputSchema,
  type CalendarEventDto,
  type ReminderDto,
  type ReminderInput,
  type TaskSchedule,
  type TodoDto,
} from '@gepurzel/shared';
import { useMe } from '../auth';
import { EventTasks } from '../calendar/EventTasks';
import { AvatarStack } from '../components/Avatar';
import { ActionRow, FormGroup, ListGroup, ListRow, OptionRow, SwitchRow } from '../components/List';
import { Notice } from '../components/Notice';
import { FormError } from '../components/FormError';
import { Collapse, PageStack } from '../components/PageStack';
import { PeopleOptions } from '../components/PeopleOptions';
import {
  defaultReminder,
  reminderToInput,
  type ReminderAnchorKind,
} from '../components/ReminderEditor';
import { ReminderDetail, ReminderList, reminderValue } from '../components/ReminderPages';
import { EntryHeader, Sheet } from '../components/Sheet';
import { NoteInput, TitleInput } from '../components/TitleInput';
import {
  useDeleteEvent,
  useDeleteTodo,
  useEventEntry,
  useEvents,
  useItemReminders,
  useMembers,
  usePatchTodo,
  useProjects,
  useSaveEventEntry,
  useSaveReminder,
  useSaveTodo,
} from '../data/hooks';
import { addDays, formatShortDate, formatTime, startOfDay } from '../lib/dates';
import { entryKind } from './entryKind';
import { MULTI_DAY_TASK, SlotDetail, SlotRows } from './SchedulePicker';
import { suggestedStart } from './schedule';
import { eventSlot, newSlot, sameSlot, slotRange, type SlotDraft } from './slotTime';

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

/** Detailansichten des Dialogs; die Hauptansicht ist der leere Stapel */
type View = 'slot' | 'people' | 'project' | 'reminders' | 'reminder';

/**
 * Gemeinsamer Dialog zum Anlegen und Bearbeiten. Ein Eintrag besteht aus
 * - Titel, Notiz und „Für wen?“ für den ganzen Eintrag,
 * - beliebig vielen Terminen, jeder mit eigener Zeit, eigenem Ort und eigenen Erinnerungen,
 * - optional einer Aufgabe mit Projekt, die für den ganzen Eintrag gilt,
 * - ohne Termin auch einer eigenständigen Erinnerung („Nur erinnern“).
 * Gespeichert wird mit Aufgabe eine einzige Aufgabe mit allen Terminen, sonst ein gemeinsamer
 * Eintrag aus Terminen (`groupId`) bzw. eigenständige Erinnerungen (Text = Titel).
 * Einzelheiten öffnen sich als Seiten im selben Sheet (PageStack). Alles bleibt Entwurf, bis
 * der Haken der Hauptansicht speichert; ✕ verwirft ihn.
 * Ein bestehender Termin (`event`) wird mit „Als Aufgabe“ zu einer abhakbaren Aufgabe.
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
  // Beim Bearbeiten erst alles laden, damit der Dialog vollständig startet
  const reminders = useItemReminders({ todoId: open && todo ? todo.id : undefined });
  const entry = useEventEntry(open && !todo ? event?.id : undefined);
  const editing = Boolean(todo ?? event);
  const source = todo ? reminders : entry;
  const ready = !editing || source.data !== undefined;
  const title = editing ? 'Eintrag bearbeiten' : 'Neuer Eintrag';
  return (
    <Sheet title={title} open={open} onClose={onClose} ownHeader>
      {open && !ready && (
        <div className="sheet-page">
          <EntryHeader title={title} saveLabel="Speichern" disabled onClose={onClose} />
          <FormError error={source.error} />
        </div>
      )}
      {open && ready && (
        <TodoForm
          heading={title}
          key={todo?.id ?? event?.id ?? 'neu'}
          todo={todo ?? null}
          events={todo || !event ? [] : (entry.data?.events ?? [])}
          reminders={(todo ? reminders.data : entry.data?.reminders) ?? []}
          defaults={defaults}
          onDone={onClose}
        />
      )}
    </Sheet>
  );
}

function TodoForm({
  heading,
  todo,
  events: ownEvents,
  reminders,
  defaults,
  onDone,
}: {
  heading: string;
  todo: TodoDto | null;
  /** Bestehender Eintrag ohne Aufgabe: alle seine Termine (leer = keiner) */
  events: CalendarEventDto[];
  reminders: ReminderDto[];
  defaults?: TodoDefaults;
  onDone: () => void;
}) {
  const members = useMembers();
  const me = useMe();
  const save = useSaveTodo();
  const saveEntry = useSaveEventEntry();
  const saveReminder = useSaveReminder();
  const patch = usePatchTodo();
  const projects = useProjects();
  const remove = useDeleteTodo();
  const removeEntry = useDeleteEvent();
  const dayStart = startOfDay(new Date());
  // nur für den Hinweis „Gehört zu …“ (Aufgaben aus der Checkliste eines Termins)
  const events = useEvents(addDays(dayStart, -7), addDays(dayStart, 120));

  const event = ownEvents[0] ?? null;
  const [title, setTitle] = useState(todo?.title ?? event?.title ?? '');
  const [notes, setNotes] = useState(todo?.notes ?? event?.notes ?? '');
  // Jeder Termin trägt seine Erinnerungen selbst
  const [slots, setSlots] = useState<SlotDraft[]>(() => {
    const own = (match: (r: ReminderDto) => boolean) =>
      reminders.filter(match).map(reminderToInput);
    if (todo) {
      return todo.slots.map((s) => ({ ...s, reminders: own((r) => r.slotId === s.id) }));
    }
    if (ownEvents.length) {
      return ownEvents.map((e) => ({ ...eventSlot(e), reminders: own((r) => r.eventId === e.id) }));
    }
    const first = defaults?.schedule;
    return first?.plannedDate ? [first as SlotDraft] : [];
  });
  /** Erinnerungen des Eintrags ohne Termin: fester Tag oder (Altbestand) zur Fälligkeit */
  const [loose, setLoose] = useState<ReminderInput[]>(() => {
    if (defaults?.kind === 'reminder') return [defaultReminder('none', localIsoDate(new Date()))];
    return todo ? reminders.filter((r) => r.slotId === null).map(reminderToInput) : [];
  });
  // Eine bestehende Aufgabe bleibt eine Aufgabe; neu im Kalender zuerst nur ein Termin
  const [isTask, setIsTask] = useState(
    todo !== null ||
      (event === null && defaults?.kind !== 'event' && defaults?.kind !== 'reminder'),
  );
  // Leer = alle. Ein neuer Termin aus dem Kalender gehört zunächst der Person, die ihn anlegt
  const [people, setPeople] = useState<string[]>(() => {
    if (todo) return todo.assigneeIds;
    if (event) {
      const ids = event.participantIds;
      return members.data?.every((m) => ids.includes(m.id)) ? [] : ids;
    }
    return defaults?.kind === 'event' && me.data ? [me.data.user.id] : [];
  });
  // Bleibt im Entwurf, auch wenn „Als Aufgabe“ zwischendurch aus ist
  const [projectId, setProjectId] = useState(todo?.projectId ?? defaults?.projectId ?? '');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [validationError, setValidationError] = useState<Error | null>(null);

  const [stack, setStack] = useState<View[]>([]);
  /** Termin, dessen Detail offen ist; null = Erinnerungen ohne Termin */
  const [slotIndex, setSlotIndex] = useState<number | null>(null);
  const [reminderIndex, setReminderIndex] = useState(0);
  /** Gerade hinzugefügt: unberührt nimmt „Zurück“ es wieder weg */
  const [added, setAdded] = useState<string | null>(null);

  const eventId = todo?.eventId ?? defaults?.eventId ?? null;
  const today = localIsoDate(new Date());
  const hasSlots = slots.length > 0;
  // Ein bestehender Eintrag aus Terminen geht ohne Termine nur als Aufgabe weiter
  const lostEvent = event !== null && !isTask && !hasSlots;
  const nothingChosen = lostEvent || (!isTask && !hasSlots && loose.length === 0);
  const multiDayTask = isTask && slots.some((s) => s.endDate);
  const project = projects.data?.find((p) => p.id === projectId);

  /** Termine ohne Aufgabe: ein gemeinsamer Eintrag */
  function submitEvents() {
    const parsed = eventEntrySchema.safeParse({
      id: event?.id,
      title,
      notes: notes || null,
      // Termine speichern die Beteiligten einzeln: „Alle“ sind alle Mitglieder
      participantIds: people.length ? people : (members.data ?? []).map((m) => m.id),
      events: slots.map((slot, index) => {
        const range = slotRange(slot, DEFAULT_EVENT_MINUTES);
        // Zeit nicht geändert: genau so lassen
        const before = ownEvents.find((e) => e.id === slot.id);
        const same = before && sameSlot(slot, eventSlot(before));
        return {
          id: before?.id,
          allDay: slot.startMinute === null,
          startsAt: same ? before.startsAt : range.start.toISOString(),
          endsAt: same ? before.endsAt : range.end.toISOString(),
          location: slot.location?.trim() || null,
          // Eine eigenständige Erinnerung geht mit dem ersten Termin mit
          reminders: [...(slot.reminders ?? []), ...(index === 0 ? loose : [])],
        };
      }),
    });
    if (!parsed.success) {
      setValidationError(new Error(parsed.error.issues[0]?.message));
      return;
    }
    setValidationError(null);
    saveEntry.mutate(parsed.data, { onSuccess: onDone });
  }

  /** Nur Erinnerung: eigenständige Erinnerungen, Text sonst der Titel */
  async function submitReminders() {
    const inputs = [];
    for (const r of loose) {
      const parsed = reminderCreateSchema.safeParse({
        ...r,
        id: undefined,
        text: r.text?.trim() || title.trim() || null,
        personIds: people,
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

  function submitTask() {
    if (multiDayTask) {
      setValidationError(new Error(MULTI_DAY_TASK));
      return;
    }
    // Aus Terminen wird eine Aufgabe: ihre Erinnerungen werden neu angelegt
    const keepIds = (r: ReminderInput) => (event ? { ...r, id: undefined } : r);
    const parsed = todoInputSchema.safeParse({
      title,
      slots,
      reminders: [
        ...slots.flatMap((s, i) =>
          (s.reminders ?? []).map((r) => ({ ...keepIds(r), slotIndex: i })),
        ),
        ...loose.map((r) => ({ ...keepIds(r), slotIndex: null })),
      ],
      assigneeIds: people,
      projectId: projectId || null,
      notes: notes || null,
      // Was der Dialog nicht (mehr) zeigt, bleibt beim Bearbeiten unverändert
      dueDate: todo?.dueDate ?? null,
      eventId,
      kind: todo?.kind ?? 'TASK',
      color: todo?.color ?? event?.color ?? null,
    });
    if (!parsed.success) {
      setValidationError(new Error(parsed.error.issues[0]?.message));
      return;
    }
    setValidationError(null);
    save.mutate(
      { id: todo?.id, input: parsed.data },
      {
        // Die Aufgabe trägt jetzt die Termine, der alte Eintrag entfällt
        onSuccess: () => (event ? removeEntry.mutate(event.id, { onSuccess: onDone }) : onDone()),
      },
    );
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    // Aus einer Aufgabe der Checkliste (eigener Dialog im Formular): nur diese speichern
    if (e.target !== e.currentTarget) return;
    if (nothingChosen || stack.length > 0) return;
    if (isTask) submitTask();
    else if (hasSlots) submitEvents();
    else void submitReminders();
  }

  /* ---------- Detailansichten ---------- */

  const view = stack.at(-1) ?? 'main';
  const slot = slotIndex === null ? undefined : slots[slotIndex];
  const setSlot = (next: SlotDraft) => setSlots(slots.map((s, i) => (i === slotIndex ? next : s)));
  const slotReminders = slotIndex === null ? loose : (slot?.reminders ?? []);
  const setSlotReminders = (list: ReminderInput[]) =>
    slotIndex === null ? setLoose(list) : slot && setSlot({ ...slot, reminders: list });
  const reminder = slotReminders[reminderIndex] ?? null;
  const anchor: ReminderAnchorKind = slot
    ? slot.startMinute === null
      ? 'day'
      : 'timed'
    : reminder?.kind === 'RELATIVE'
      ? 'day'
      : 'none';
  const defaultDate = slot?.plannedDate ?? todo?.dueDate ?? today;

  /** Übernehmen: aus dem Termin bzw. einer Auswahl zur Hauptansicht, sonst zum Termin zurück */
  function done() {
    setAdded(null);
    setStack(stack.includes('slot') && view !== 'slot' ? ['slot'] : []);
  }

  function back() {
    let left = slotReminders.length;
    if (view === 'slot' && added !== null && JSON.stringify(slot) === added) {
      setSlots(slots.filter((_, i) => i !== slotIndex));
    }
    if (view === 'reminder' && added !== null && JSON.stringify(reminder) === added) {
      setSlotReminders(slotReminders.filter((_, i) => i !== reminderIndex));
      left -= 1;
    }
    if (view === 'slot' || view === 'reminder') setAdded(null);
    const next = stack.slice(0, -1);
    // Eine Liste mit nur einer Erinnerung gibt es nicht
    setStack(next.at(-1) === 'reminders' && left < 2 ? next.slice(0, -1) : next);
  }

  function openSlot(index: number) {
    setAdded(null);
    setSlotIndex(index);
    setStack(['slot']);
  }

  function addSlot() {
    const next = newSlot(slots);
    setSlots([...slots, next]);
    setSlotIndex(slots.length);
    setAdded(JSON.stringify(next));
    setStack(['slot']);
  }

  function openReminder(index: number) {
    setAdded(null);
    setReminderIndex(index);
    setStack([...stack, 'reminder']);
  }

  /** Weitere Erinnerung am Termin bzw. am Eintrag */
  function addReminder() {
    const next = defaultReminder(slot ? anchor : 'none', defaultDate);
    if (!slot) next.atMinute = suggestedStart(next.date ?? defaultDate);
    setSlotReminders([...slotReminders, next]);
    setReminderIndex(slotReminders.length);
    setAdded(JSON.stringify(next));
    setStack(slot ? ['slot', 'reminders', 'reminder'] : ['reminder']);
  }

  /** „Nur erinnern“: ohne Termin, gleich mit Tag und Uhrzeit */
  function remindOnly() {
    const next = {
      ...defaultReminder('none', today),
      atMinute: suggestedStart(today),
    };
    setSlotIndex(null);
    setLoose([...loose, next]);
    setReminderIndex(loose.length);
    setAdded(JSON.stringify(next));
    setStack(['reminder']);
  }

  function setReminder(next: ReminderInput | null) {
    if (next) {
      const list = [...slotReminders];
      list[Math.min(reminderIndex, list.length)] = next;
      setSlotReminders(list);
      return;
    }
    const rest = slotReminders.filter((_, i) => i !== reminderIndex);
    setSlotReminders(rest);
    // „Keine“ lässt die Auswahl offen; entfernt aus mehreren: eine Ebene zurück
    if (!slot) setStack([]);
    else if (slotReminders.length > 1) setStack(rest.length > 1 ? ['slot', 'reminders'] : ['slot']);
  }

  /** Gespeicherte Termine, die beim Löschen mit verschwinden */
  const slotTotal = todo ? todo.slots.length : ownEvents.length;
  const saving = save.isPending || saveEntry.isPending || saveReminder.isPending;
  const page =
    view === 'slot'
      ? `slot-${slotIndex}`
      : view === 'reminder'
        ? `reminder-${slotIndex}-${reminderIndex}`
        : view;
  const entryTitle = title.trim() || null;
  const kind = entryKind({ isTask, slotCount: slots.length, reminderCount: loose.length });
  const doneBy = members.data?.find((m) => m.id === todo?.doneById);
  const linkedEvent = events.data?.find((e) => e.id === eventId);
  const detailHeader = (heading: string) => (
    <EntryHeader
      back
      title={heading}
      subtitle={entryTitle}
      saveLabel="Übernehmen"
      onSave={done}
      onClose={back}
    />
  );
  const warning = multiDayTask
    ? MULTI_DAY_TASK
    : lostEvent
      ? 'Ohne Termin geht dieser Eintrag nur als Aufgabe weiter: Termin hinzufügen, „Als Aufgabe“ einschalten oder ganz unten löschen.'
      : nothingChosen
        ? 'Füge einen Termin oder eine Erinnerung hinzu oder schalte „Als Aufgabe“ ein.'
        : null;

  return (
    <form onSubmit={onSubmit} noValidate autoComplete="off" className="sheet-stack">
      <PageStack page={page} depth={stack.length} onBack={back}>
        {view === 'main' && (
          <>
            <EntryHeader
              title={heading}
              subtitle={kind}
              saveLabel={todo || event ? 'Speichern' : 'Hinzufügen'}
              disabled={nothingChosen || saving}
              onClose={onDone}
            />

            <ListGroup even>
              <TitleInput value={title} onChange={setTitle} autoFocus={!todo && !event} />
              <NoteInput value={notes} onChange={setNotes} />
              <ListRow
                icon={UsersIcon}
                label="Für wen?"
                value={<AvatarStack size="sm" personIds={people} members={members.data} />}
                onClick={() => setStack(['people'])}
              />
            </ListGroup>

            <SlotRows
              slots={slots}
              onOpen={openSlot}
              onAdd={addSlot}
              footer={
                !hasSlots &&
                loose.length === 0 && (
                  <ActionRow icon={BellIcon} quiet onClick={remindOnly}>
                    Nur erinnern
                  </ActionRow>
                )
              }
            >
              {loose.map((r, i) => (
                <ListRow
                  key={r.id ?? `erinnerung-${i}`}
                  icon={BellIcon}
                  label={reminderValue(r)}
                  detail={r.text || 'Erinnerung ohne Termin'}
                  onClick={() => {
                    setSlotIndex(null);
                    openReminder(i);
                  }}
                />
              ))}
            </SlotRows>

            <div>
              <FormGroup label="Aufgabe">
                <ListGroup>
                  <SwitchRow
                    icon={CheckCircleIcon}
                    label="Als Aufgabe"
                    checked={isTask}
                    // eine bestehende Aufgabe bleibt eine Aufgabe
                    disabled={todo !== null}
                    onChange={setIsTask}
                  />
                  <Collapse open={isTask}>
                    <ListRow
                      icon={FolderIcon}
                      label="Projekt"
                      value={project?.name ?? 'Keins'}
                      onClick={() => setStack(['project'])}
                    />
                  </Collapse>
                  {/* Nur eine gespeicherte Aufgabe lässt sich erledigen */}
                  {todo && (
                    <ActionRow
                      icon={todo.done ? ArrowCounterClockwiseIcon : CheckIcon}
                      disabled={patch.isPending}
                      onClick={() =>
                        patch.mutate(
                          { id: todo.id, patch: { done: !todo.done } },
                          { onSuccess: onDone },
                        )
                      }
                    >
                      {todo.done ? 'Wieder öffnen' : 'Als erledigt markieren'}
                    </ActionRow>
                  )}
                </ListGroup>
              </FormGroup>
              {todo?.done && (
                <p className="form-hint">
                  Erledigt
                  {doneBy ? ` von ${doneBy.displayName}` : ''}
                  {todo.doneAt
                    ? ` am ${formatShortDate.format(new Date(todo.doneAt))}, ${formatTime.format(new Date(todo.doneAt))}`
                    : ''}
                </p>
              )}
              {warning && <Notice tone="warning">{warning}</Notice>}
              {linkedEvent && (
                <p className="form-hint">
                  Gehört zu „{linkedEvent.title}“ am{' '}
                  {formatShortDate.format(new Date(linkedEvent.startsAt))}.
                </p>
              )}
            </div>

            <FormError
              error={
                validationError ??
                save.error ??
                saveEntry.error ??
                saveReminder.error ??
                patch.error ??
                remove.error ??
                removeEntry.error
              }
            />

            {/* Checkliste des Eintrags: eigene Aufgaben dazu, z. B. „Tisch decken“ */}
            {event && !isTask && <EventTasks eventId={event.id} />}

            {ownEvents.some((e) => e.source === 'google') && (
              <p className="form-hint">
                <GoogleLogoIcon className="icon-xs" weight="bold" aria-hidden /> Mit Google Kalender
                verbunden. Änderungen werden dort übernommen.
              </p>
            )}

            {/* Löscht den ganzen Eintrag, nicht nur einzelne Termine: darum nachfragen */}
            {(todo || event) && (
              <ListGroup>
                <ActionRow
                  centered
                  disabled={remove.isPending || removeEntry.isPending}
                  onClick={() => {
                    if (!confirmDelete) setConfirmDelete(true);
                    else if (todo) remove.mutate(todo.id, { onSuccess: onDone });
                    else if (event) removeEntry.mutate(event.id, { onSuccess: onDone });
                  }}
                >
                  {!confirmDelete
                    ? 'Löschen'
                    : slotTotal > 1
                      ? `Wirklich löschen, mit ${slotTotal} Terminen?`
                      : 'Wirklich löschen?'}
                </ActionRow>
              </ListGroup>
            )}
          </>
        )}

        {view === 'slot' && slot && (
          <>
            {detailHeader(slot.id ? 'Termin bearbeiten' : 'Neuer Termin')}
            <SlotDetail
              slot={slot}
              multiDay={!isTask}
              onChange={setSlot}
              onRemove={() => {
                setSlots(slots.filter((_, i) => i !== slotIndex));
                setAdded(null);
                setStack([]);
              }}
              onOpenReminders={() => {
                if (slotReminders.length > 1) setStack(['slot', 'reminders']);
                else {
                  setReminderIndex(0);
                  setStack(['slot', 'reminder']);
                }
              }}
            />
          </>
        )}

        {view === 'people' && (
          <>
            {detailHeader('Für wen?')}
            <div>
              <PeopleOptions
                label="Für wen?"
                members={members.data}
                value={people}
                onChange={setPeople}
              />
              <p className="form-hint">
                Du kannst mehrere Personen wählen.
                {isTask && ' Erledigt eine Person die Aufgabe, ist sie für alle erledigt.'}
              </p>
            </div>
          </>
        )}

        {view === 'project' && (
          <>
            {detailHeader('Projekt')}
            <ListGroup role="radiogroup" aria-label="Projekt">
              <OptionRow
                label="Kein Projekt"
                selected={projectId === ''}
                onClick={() => setProjectId('')}
              />
              {projects.data
                ?.filter((p) => !p.archived || p.id === projectId)
                .map((p) => (
                  <OptionRow
                    key={p.id}
                    label={p.name}
                    selected={p.id === projectId}
                    onClick={() => setProjectId(p.id)}
                  />
                ))}
            </ListGroup>
          </>
        )}

        {view === 'reminders' && (
          <>
            {detailHeader('Erinnerungen')}
            <ReminderList value={slotReminders} onOpen={openReminder} onAdd={addReminder} />
          </>
        )}

        {view === 'reminder' && (
          <>
            {detailHeader('Erinnerung')}
            <ReminderDetail
              value={reminder}
              anchor={anchor}
              defaultDate={defaultDate}
              removable={!slot || slotReminders.length > 1}
              onChange={setReminder}
              onAdd={slotReminders.length === 1 ? addReminder : undefined}
            />
          </>
        )}
      </PageStack>
    </form>
  );
}
