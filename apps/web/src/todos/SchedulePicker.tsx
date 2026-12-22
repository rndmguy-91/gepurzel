import { useState, type ReactNode } from 'react';
import { PlusIcon, XIcon } from '@phosphor-icons/react';
import {
  addIsoDays,
  localIsoDate,
  MAX_SLOTS,
  minuteToTime,
  MINUTES_PER_DAY,
  normalizeSchedule,
  timeToMinute,
  type TaskSlot,
  type TodoDto,
} from '@gepurzel/shared';
import { FormError } from '../components/FormError';
import { Sheet } from '../components/Sheet';
import { TimeInput } from '../components/TimeInput';
import { ToggleBox } from '../components/ToggleBox';
import { usePatchTodo } from '../data/hooks';
import { scheduleLabel, suggestedStart } from './schedule';

/** Dauer, wenn man „Ganztägig“ ausschaltet */
const DEFAULT_DURATION = 60;

/** Schnellwahl für die Dauer (setzt das Ende) */
const DURATIONS = [
  { label: '15 Min.', minutes: 15 },
  { label: '30 Min.', minutes: 30 },
  { label: '1 Std.', minutes: 60 },
  { label: '2 Std.', minutes: 120 },
];

/** Termin im Dialog (mit Kennung, sobald er gespeichert ist) */
export type SlotDraft = TaskSlot;

const todaySlot = (): SlotDraft => ({
  plannedDate: localIsoDate(new Date()),
  startMinute: null,
  durationMinutes: null,
});

/** Zusammenfassung für die Kopfzeile, z. B. „Heute 12:00–13:00“ oder „Morgen · ganztägig“ */
export function slotSummary(slot: TaskSlot): string {
  const label = scheduleLabel(slot) ?? '';
  return slot.startMinute === null ? `${label} · ganztägig` : label;
}

/**
 * Kasten „Termin“: Schalter an = eingeplant. Je Termin Datum, Beginn und Ende und
 * „Ganztägig“; jeder weitere Termin und „Weiteren Termin hinzufügen“ stehen unter einer
 * Trennlinie. Schalter aus entfernt alle Termine; wieder an stellt die letzten her.
 * `children` stehen ganz unten im Kasten.
 */
export function ScheduleBox({
  slots,
  onChange,
  locked = false,
  children,
}: {
  slots: SlotDraft[];
  onChange: (slots: SlotDraft[]) => void;
  /** Schalter nicht bedienbar (bestehender Termin bleibt ein Termin) */
  locked?: boolean;
  children?: ReactNode;
}) {
  const [last, setLast] = useState<SlotDraft[]>(slots.length ? slots : [todaySlot()]);
  const on = slots.length > 0;
  // Aus: die letzten Termine bleiben (unsichtbar) stehen, damit das Zuklappen weich läuft
  const shown = on ? slots : last;
  const change = (next: SlotDraft[]) => {
    if (next.length) setLast(next);
    onChange(next);
  };
  const setSlot = (index: number, slot: SlotDraft) =>
    change(shown.map((s, i) => (i === index ? slot : s)));
  const removeSlot = (index: number) => change(shown.filter((_, i) => i !== index));
  // Neuer Termin: einen Tag nach dem letzten, zur selben Zeit (ohne Kennung: ein neuer)
  const addSlot = () => {
    const prev = shown.at(-1) ?? todaySlot();
    change([
      ...shown,
      {
        plannedDate: addIsoDays(prev.plannedDate, 1),
        startMinute: prev.startMinute,
        durationMinutes: prev.durationMinutes,
      },
    ]);
  };

  const summary = on
    ? `${slotSummary(slots[0]!)}${slots.length > 1 ? ` · ${slots.length} Termine` : ''}`
    : null;

  return (
    <ToggleBox
      title="Termin"
      summary={summary}
      on={on}
      onToggle={(next) => change(next ? last : [])}
      locked={locked}
    >
      {shown.map((slot, i) => (
        <div key={i} className="slot-section">
          {shown.length > 1 && (
            <div className="slot-section-head">
              <span>Termin {i + 1}</span>
              <button
                type="button"
                className="icon-button"
                aria-label={`Termin ${i + 1} entfernen`}
                onClick={() => removeSlot(i)}
              >
                <XIcon className="icon-sm" aria-hidden />
              </button>
            </div>
          )}
          <SlotFields value={slot} onChange={(next) => setSlot(i, next)} />
        </div>
      ))}
      {shown.length < MAX_SLOTS && (
        <button type="button" className="slot-add" onClick={addSlot}>
          <PlusIcon className="icon-sm" weight="bold" aria-hidden /> Weiteren Termin hinzufügen
        </button>
      )}
      {children}
    </ToggleBox>
  );
}

function SlotFields({
  value,
  onChange,
}: {
  value: SlotDraft;
  onChange: (value: SlotDraft) => void;
}) {
  const { plannedDate, startMinute, durationMinutes } = value;
  // Kennung und Erinnerungen bleiben erhalten (sonst entstünde ein neuer Termin)
  const set = (next: Partial<TaskSlot>) => {
    const result = normalizeSchedule({ ...value, ...next });
    if (result.ok && result.value.plannedDate) {
      onChange({ ...value, ...(result.value as TaskSlot) });
    }
  };
  const allDay = startMinute === null;
  const endMinute = startMinute === null ? null : startMinute + (durationMinutes ?? 0);

  return (
    <>
      <label className="field">
        <span>Datum</span>
        <input
          type="date"
          value={plannedDate}
          onChange={(e) => e.target.value && set({ plannedDate: e.target.value })}
        />
      </label>

      {!allDay && (
        <div className="field-pair">
          <TimeInput
            label="Beginn"
            value={minuteToTime(startMinute)}
            onChange={(time) => {
              const minute = timeToMinute(time);
              if (minute === null) return;
              // Dauer behalten, aber nicht über Mitternacht hinaus
              const keep = Math.min(durationMinutes ?? DEFAULT_DURATION, MINUTES_PER_DAY - minute);
              set({ startMinute: minute, durationMinutes: keep || null });
            }}
          />
          <TimeInput
            label="Ende"
            value={
              endMinute === null || durationMinutes === null
                ? ''
                : minuteToTime(endMinute % MINUTES_PER_DAY)
            }
            onChange={(time) => {
              const minute = timeToMinute(time);
              // Ende vor dem Beginn: ohne Ende (nur Startzeit)
              set({
                durationMinutes:
                  minute === null || minute <= startMinute ? null : minute - startMinute,
              });
            }}
          />
        </div>
      )}

      {!allDay && (
        <div className="chips duration-chips" role="group" aria-label="Dauer">
          {DURATIONS.map((d) => (
            <button
              key={d.minutes}
              type="button"
              className={durationMinutes === d.minutes ? 'chip selected' : 'chip'}
              aria-pressed={durationMinutes === d.minutes}
              // nicht über Mitternacht hinaus
              disabled={startMinute + d.minutes > MINUTES_PER_DAY}
              onClick={() => set({ durationMinutes: d.minutes })}
            >
              {d.label}
            </button>
          ))}
        </div>
      )}

      <label className="switch-row">
        <span>Ganztägig</span>
        <input
          type="checkbox"
          role="switch"
          className="switch"
          checked={allDay}
          onChange={(e) =>
            set(
              e.target.checked
                ? { startMinute: null }
                : { startMinute: suggestedStart(plannedDate), durationMinutes: DEFAULT_DURATION },
            )
          }
        />
      </label>
    </>
  );
}

/**
 * „Einplanen“ als eigenes Sheet, z. B. aus einer Zeile der Aufgabenliste oder vom
 * Startbildschirm (Neu planen). Derselbe Kasten wie im Dialog; Schalter aus nimmt alle
 * Termine weg, die Aufgabe bleibt.
 */
export function ScheduleSheet({ task, onClose }: { task: TodoDto; onClose: () => void }) {
  const patch = usePatchTodo();
  const [slots, setSlots] = useState<TaskSlot[]>(() =>
    task.slots.length ? task.slots : [todaySlot()],
  );
  // Nichts eingeplant und nichts geplant gewesen: es gibt nichts zu übernehmen
  const unchanged = slots.length === 0 && task.slots.length === 0;

  return (
    <Sheet title={`Einplanen: ${task.title}`} open onClose={onClose}>
      <div className="sheet-form">
        <ScheduleBox slots={slots} onChange={setSlots} />
        <FormError error={patch.error} />
        <button
          type="button"
          className="button block"
          disabled={patch.isPending || unchanged}
          onClick={() => patch.mutate({ id: task.id, patch: { slots } }, { onSuccess: onClose })}
        >
          {slots.length ? 'Übernehmen' : 'Planung entfernen'}
        </button>
      </div>
    </Sheet>
  );
}
