import { useState, type ReactNode } from 'react';
import {
  BellIcon,
  CalendarBlankIcon,
  MapPinIcon,
  PlusIcon,
  TrashIcon,
} from '@phosphor-icons/react';
import {
  localDateTime,
  MAX_SLOTS,
  minuteToTime,
  MINUTES_PER_DAY,
  timeToMinute,
  type TodoDto,
} from '@gepurzel/shared';
import { DateInput } from '../components/DateInput';
import { ActionRow, FormGroup, FormRow, ListGroup, ListRow, SwitchRow } from '../components/List';
import { Notice } from '../components/Notice';
import { FormError } from '../components/FormError';
import { Collapse, PageStack } from '../components/PageStack';
import { remindersValue } from '../components/ReminderPages';
import { EntryHeader, Sheet } from '../components/Sheet';
import { TimeInput } from '../components/TimeInput';
import { usePatchTodo } from '../data/hooks';
import { plainLabel } from '../lib/noAutofill';
import { suggestedStart } from './schedule';
import {
  daysBetween,
  endDateOf,
  endOf,
  newSlot,
  slotLabel,
  slotOrder,
  withEnd,
  withEndDate,
  withStartDate,
  type SlotDraft,
} from './slotTime';

/** Dauer, wenn man „Ganztägig“ ausschaltet */
const DEFAULT_DURATION = 60;

/** Schnellwahl für die Dauer (setzt das Ende) */
const DURATIONS = [
  { label: '15 Min.', minutes: 15 },
  { label: '30 Min.', minutes: 30 },
  { label: '1 Std.', minutes: 60 },
  { label: '2 Std.', minutes: 120 },
];

/** Hinweis, wenn eine Aufgabe über mehrere Tage gehen soll (das können nur reine Termine) */
export const MULTI_DAY_TASK =
  'Eine Aufgabe endet am selben Tag. Über mehrere Tage gehen nur Termine ohne „Aufgabe“.';

function SlotFields({
  value,
  onChange,
  multiDay,
}: {
  value: SlotDraft;
  onChange: (value: SlotDraft) => void;
  multiDay: boolean;
}) {
  const { plannedDate, startMinute } = value;
  const allDay = startMinute === null;
  const end = endOf(value);

  function setStartTime(time: string) {
    const minute = timeToMinute(time);
    if (minute === null || startMinute === null) return;
    // Länge behalten; eine Aufgabe endet spätestens um Mitternacht
    const next = (end ?? startMinute + DEFAULT_DURATION) + minute - startMinute;
    onChange(
      withEnd(
        { ...value, startMinute: minute },
        multiDay || value.endDate ? next : Math.min(next, MINUTES_PER_DAY),
      ),
    );
  }

  function setEndTime(time: string) {
    const minute = timeToMinute(time);
    if (minute === null || startMinute === null) return onChange(withEnd(value, null));
    // Mitternacht zählt noch zum Tag davor
    const days = end === null || end === MINUTES_PER_DAY ? 0 : Math.floor(end / MINUTES_PER_DAY);
    const next = days * MINUTES_PER_DAY + minute;
    // Uhrzeit vor dem Beginn: gemeint ist der nächste Tag
    onChange(withEnd(value, next <= startMinute ? next + MINUTES_PER_DAY : next));
  }

  function setAllDay(on: boolean) {
    const days = value.endDate ? daysBetween(plannedDate, value.endDate) : 0;
    const base: SlotDraft = { ...value, startMinute: null, durationMinutes: null };
    delete base.endMinute;
    if (on) return onChange(base);
    const start = suggestedStart(plannedDate);
    onChange(
      withEnd(
        { ...base, startMinute: start },
        days * MINUTES_PER_DAY + Math.min(start + DEFAULT_DURATION, MINUTES_PER_DAY),
      ),
    );
  }

  return (
    <>
      <FormRow label="Beginn">
        <DateInput
          label="Beginn, Datum"
          value={plannedDate}
          onChange={(day) => day && onChange(withStartDate(value, day))}
        />
        {startMinute !== null && (
          <TimeInput label="Beginn" value={minuteToTime(startMinute)} onChange={setStartTime} />
        )}
      </FormRow>

      <FormRow label="Ende">
        <DateInput
          label="Ende, Datum"
          value={endDateOf(value)}
          min={plannedDate}
          onChange={(day) => day && onChange(withEndDate(value, day))}
        />
        {!allDay && (
          <TimeInput
            label="Ende"
            value={end === null ? '' : minuteToTime(end % MINUTES_PER_DAY)}
            onChange={setEndTime}
          />
        )}
      </FormRow>

      {!multiDay && value.endDate && <Notice tone="warning">{MULTI_DAY_TASK}</Notice>}

      <Collapse open={!allDay}>
        <div className="list-row form-row">
          <div className="duration-chips" role="group" aria-label="Dauer">
            {DURATIONS.map((d) => {
              const selected = startMinute !== null && end === startMinute + d.minutes;
              return (
                <button
                  key={d.minutes}
                  type="button"
                  className={selected ? 'chip selected' : 'chip'}
                  aria-pressed={selected}
                  // eine Aufgabe geht nicht über Mitternacht hinaus
                  disabled={!multiDay && (startMinute ?? 0) + d.minutes > MINUTES_PER_DAY}
                  onClick={() =>
                    startMinute !== null && onChange(withEnd(value, startMinute + d.minutes))
                  }
                >
                  {d.label}
                </button>
              );
            })}
          </div>
        </div>
      </Collapse>

      <SwitchRow icon={CalendarBlankIcon} label="Ganztägig" checked={allDay} onChange={setAllDay} />
    </>
  );
}

const monthShort = new Intl.DateTimeFormat('de-DE', { month: 'short' });

/** Kleine Kalenderkachel: Monat und Tag */
function DateTile({ day }: { day: string }) {
  const date = localDateTime(day);
  return (
    <span className="date-tile" aria-label={date.toLocaleDateString('de-DE')}>
      <span>{monthShort.format(date).replace('.', '').slice(0, 3)}</span>
      <strong>{date.getDate()}</strong>
    </span>
  );
}

/**
 * Alle Termine kompakt untereinander, in zeitlicher Reihenfolge: Kalenderkachel, Tag und Zeit,
 * darunter Ort und Erinnerung. Antippen öffnet die Detailansicht; am Ende „Termin hinzufügen“.
 * `children` (eigenständige Erinnerungen) stehen in derselben Karte vor, `footer` („Nur
 * erinnern“) nach dieser Aktion.
 */
export function SlotRows({
  slots,
  onOpen,
  onAdd,
  children,
  footer,
}: {
  slots: SlotDraft[];
  onOpen: (index: number) => void;
  onAdd: () => void;
  children?: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <FormGroup label="Termine">
      <ListGroup>
        {slotOrder(slots).map((i) => {
          const slot = slots[i]!;
          const reminders = slot.reminders ?? [];
          return (
            <ListRow
              key={slot.id ?? `neu-${i}`}
              leading={<DateTile day={slot.plannedDate} />}
              leadingSize="tile"
              label={slotLabel(slot)}
              detail={
                slot.location || reminders.length > 0 ? (
                  <span className="slot-meta">
                    {slot.location && (
                      <span>
                        <MapPinIcon className="icon-xs" aria-label="Ort" />
                        <span>{slot.location}</span>
                      </span>
                    )}
                    {reminders.length > 0 && (
                      <span>
                        <BellIcon className="icon-xs" aria-label="Erinnerung" />
                        <span>{remindersValue(reminders)}</span>
                      </span>
                    )}
                  </span>
                ) : undefined
              }
              onClick={() => onOpen(i)}
            />
          );
        })}
        {children}
        {slots.length < MAX_SLOTS && (
          <ActionRow icon={PlusIcon} onClick={onAdd}>
            Termin hinzufügen
          </ActionRow>
        )}
        {footer}
      </ListGroup>
    </FormGroup>
  );
}

/** Ein Termin im Detail: Zeit, darunter Ort und Erinnerung nur für ihn, zuletzt entfernen */
export function SlotDetail({
  slot,
  multiDay,
  onChange,
  onRemove,
  onOpenReminders,
}: {
  slot: SlotDraft;
  /** Darf über mehrere Tage gehen (reine Termine, nicht Aufgaben) */
  multiDay: boolean;
  onChange: (slot: SlotDraft) => void;
  onRemove: () => void;
  /** Weggelassen: Erinnerungen lassen sich hier nicht bearbeiten („Einplanen“) */
  onOpenReminders?: () => void;
}) {
  return (
    <>
      <ListGroup even>
        <SlotFields value={slot} multiDay={multiDay} onChange={onChange} />
      </ListGroup>
      <ListGroup>
        <FormRow as="label" icon={MapPinIcon} label={plainLabel('Ort')}>
          <input
            className="row-input"
            autoComplete="off"
            value={slot.location ?? ''}
            maxLength={300}
            placeholder="Hinzufügen"
            enterKeyHint="done"
            onChange={(e) => onChange({ ...slot, location: e.target.value || null })}
            onKeyDown={(e) => {
              // „Fertig“ schließt nur die Tastatur
              if (e.key !== 'Enter') return;
              e.preventDefault();
              e.currentTarget.blur();
            }}
          />
        </FormRow>
        {onOpenReminders && (
          <ListRow
            icon={BellIcon}
            label="Erinnerung"
            value={remindersValue(slot.reminders ?? [])}
            onClick={onOpenReminders}
          />
        )}
      </ListGroup>
      <ListGroup>
        <ActionRow icon={TrashIcon} danger onClick={onRemove}>
          Termin entfernen
        </ActionRow>
      </ListGroup>
    </>
  );
}

/**
 * „Einplanen“ als eigenes Sheet, z. B. aus einer Zeile der Aufgabenliste oder vom
 * Startbildschirm (Neu planen). Ein einzelner Termin steht gleich im Detail da, mehrere als
 * Übersicht. Ohne Termine bleibt die Aufgabe ungeplant bestehen.
 */
export function ScheduleSheet({
  open,
  task,
  onClose,
}: {
  open: boolean;
  task: TodoDto;
  onClose: () => void;
}) {
  return (
    <Sheet title={`Einplanen: ${task.title}`} open={open} onClose={onClose} ownHeader>
      {open && <ScheduleForm task={task} onClose={onClose} />}
    </Sheet>
  );
}

function ScheduleForm({ task, onClose }: { task: TodoDto; onClose: () => void }) {
  const patch = usePatchTodo();
  const [slots, setSlots] = useState<SlotDraft[]>(() =>
    task.slots.length ? task.slots : [newSlot([])],
  );
  const [open, setOpen] = useState<number | null>(null);
  const back = () => setOpen(null);
  // Nichts eingeplant und nichts geplant gewesen: es gibt nichts zu übernehmen
  const unchanged = slots.length === 0 && task.slots.length === 0;
  const tooLong = slots.some((s) => s.endDate);
  const add = () => {
    setSlots([...slots, newSlot(slots)]);
    setOpen(slots.length);
  };
  const detail = (index: number) => (
    <SlotDetail
      slot={slots[index]!}
      multiDay={false}
      onChange={(slot) => setSlots(slots.map((s, i) => (i === index ? slot : s)))}
      onRemove={() => {
        setSlots(slots.filter((_, i) => i !== index));
        back();
      }}
    />
  );

  return (
    <PageStack
      page={open === null ? 'main' : `slot-${open}`}
      depth={open === null ? 0 : 1}
      onBack={back}
    >
      {open === null ? (
        <>
          <EntryHeader
            title="Einplanen"
            subtitle={task.title}
            saveLabel={slots.length ? 'Übernehmen' : 'Planung entfernen'}
            disabled={patch.isPending || unchanged || tooLong}
            onSave={() => patch.mutate({ id: task.id, patch: { slots } }, { onSuccess: onClose })}
            onClose={onClose}
          />
          {slots.length === 1 ? (
            <>
              {detail(0)}
              <ListGroup>
                <ActionRow icon={PlusIcon} onClick={add}>
                  Termin hinzufügen
                </ActionRow>
              </ListGroup>
            </>
          ) : (
            <SlotRows slots={slots} onOpen={setOpen} onAdd={add} />
          )}
          {slots.length === 0 && (
            <p className="form-hint">Die Aufgabe bleibt ohne Termin in deinen Aufgaben.</p>
          )}
          <FormError error={patch.error} />
        </>
      ) : (
        <>
          <EntryHeader
            back
            title="Termin bearbeiten"
            subtitle={task.title}
            saveLabel="Übernehmen"
            onSave={back}
            onClose={back}
          />
          {detail(open)}
        </>
      )}
    </PageStack>
  );
}
