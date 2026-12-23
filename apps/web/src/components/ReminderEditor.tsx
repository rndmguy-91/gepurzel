import { Fragment } from 'react';
import { PlusIcon, XIcon } from '@phosphor-icons/react';
import {
  localIsoDate,
  MAX_REMINDERS,
  minuteToTime,
  REMINDER_PRESETS,
  reminderPreset,
  timeToMinute,
  type ReminderDto,
  type ReminderInput,
} from '@gepurzel/shared';
import { DateInput } from './DateInput';
import { ActionRow, FormRow, ListGroup } from './List';
import { TimeInput } from './TimeInput';

/**
 * Worauf sich die Erinnerungen beziehen:
 * - 'timed': Zeitpunkt mit Uhrzeit (alle Voreinstellungen, auch Minuten)
 * - 'day': ganzer Tag (nur Tage, optional mit Uhrzeit)
 * - 'none': kein Zeitpunkt (nur ein fester Tag)
 */
export type ReminderAnchorKind = 'timed' | 'day' | 'none';

/** Auswahl „festes Datum“ neben den Voreinstellungen */
export const CUSTOM = 'custom';

/** Erinnerung nach der Wahl einer Voreinstellung (`key`) oder eines festen Datums (CUSTOM) */
export function applyReminderChoice(
  current: ReminderInput,
  key: string,
  defaultDate: string,
): ReminderInput {
  if (key === CUSTOM) {
    return {
      ...current,
      kind: 'ABSOLUTE',
      offsetMinutes: null,
      offsetDays: null,
      date: current.date ?? defaultDate,
    };
  }
  const preset = REMINDER_PRESETS.find((p) => p.key === key);
  if (!preset) return current;
  return {
    ...current,
    kind: 'RELATIVE',
    ...preset.rule,
    date: null,
    // Uhrzeit gibt es nur bei Erinnerungen in Tagen
    atMinute: preset.rule.offsetDays != null ? (current.atMinute ?? null) : null,
  };
}

/** Neue Erinnerung mit einer passenden Voreinstellung */
export function defaultReminder(anchor: ReminderAnchorKind, defaultDate: string): ReminderInput {
  if (anchor === 'timed') return { kind: 'RELATIVE', offsetMinutes: 15, offsetDays: null };
  if (anchor === 'day') return { kind: 'RELATIVE', offsetMinutes: null, offsetDays: 1 };
  return { kind: 'ABSOLUTE', date: defaultDate, atMinute: null };
}

/** Bestehende Erinnerung (API) als Eingabe, mit `id`, damit sie dieselbe bleibt */
export function reminderToInput(r: ReminderDto): ReminderInput {
  return {
    id: r.id,
    kind: r.kind,
    offsetMinutes: r.offsetMinutes,
    offsetDays: r.offsetDays,
    date: r.date,
    atMinute: r.atMinute,
    text: r.text,
    color: r.color,
  };
}

/**
 * Mehrere Erinnerungen auf einmal (Datenimport) als Zeilen einer Gruppe: je Erinnerung eine
 * Auswahl wie in üblichen Kalendern („15 Min. vorher“, „1 Tag vorher“ …) oder ein fester Tag,
 * bei Tagen optional mit Uhrzeit (leer = ganzer Tag) und ein eigener Text. Einzelne
 * Erinnerungen bearbeitet ReminderDetail (ReminderPages).
 */
export function ReminderEditor({
  value,
  onChange,
  anchor,
  defaultDate = localIsoDate(new Date()),
  textPlaceholder = 'Eigener Text (optional)',
}: {
  value: ReminderInput[];
  onChange: (value: ReminderInput[]) => void;
  anchor: ReminderAnchorKind;
  defaultDate?: string;
  textPlaceholder?: string;
}) {
  const presets = REMINDER_PRESETS.filter((p) => anchor === 'timed' || !p.timedOnly);
  const set = (index: number, next: ReminderInput) =>
    onChange(value.map((r, i) => (i === index ? next : r)));

  return (
    <ListGroup even>
      {value.map((r, i) => {
        const preset = reminderPreset(r);
        // Minuten-Vorlauf, der nicht (mehr) passt, z. B. nach „Ganztägig“: als Tage zeigen
        const key =
          r.kind === 'ABSOLUTE' ? CUSTOM : preset && presets.includes(preset) ? preset.key : '';
        const absolute = r.kind === 'ABSOLUTE';
        const dayBased = !absolute && r.offsetDays != null;
        return (
          <Fragment key={r.id ?? i}>
            <FormRow label={value.length > 1 ? `Erinnerung ${i + 1}` : 'Erinnerung'}>
              <select
                className="row-select"
                aria-label={`Erinnerung ${i + 1}: wann?`}
                value={key}
                onChange={(e) => set(i, applyReminderChoice(r, e.target.value, defaultDate))}
              >
                {key === '' && <option value="">Eigener Vorlauf</option>}
                {presets.map((p) => (
                  <option key={p.key} value={p.key}>
                    {p.label}
                  </option>
                ))}
                <option value={CUSTOM}>Datum und Uhrzeit</option>
              </select>
              <button
                type="button"
                className="icon-button compact"
                aria-label={`Erinnerung ${i + 1} entfernen`}
                onClick={() => onChange(value.filter((_, j) => j !== i))}
              >
                <XIcon className="icon-sm" aria-hidden />
              </button>
            </FormRow>
            {(absolute || dayBased) && (
              <FormRow label={absolute ? 'Am' : 'Uhrzeit'}>
                {absolute && (
                  <DateInput
                    label="Datum"
                    value={r.date ?? defaultDate}
                    onChange={(date) => date && set(i, { ...r, date })}
                  />
                )}
                <TimeInput
                  label="Uhrzeit (leer = ganzer Tag)"
                  value={r.atMinute != null ? minuteToTime(r.atMinute) : ''}
                  onChange={(time) => set(i, { ...r, atMinute: timeToMinute(time) })}
                />
              </FormRow>
            )}
            <input
              className="list-row text-row"
              autoComplete="off"
              aria-label={`Erinnerung ${i + 1}: eigener Text`}
              placeholder={textPlaceholder}
              value={r.text ?? ''}
              maxLength={200}
              onChange={(e) => set(i, { ...r, text: e.target.value || null })}
            />
          </Fragment>
        );
      })}
      {value.length < MAX_REMINDERS && (
        <ActionRow
          icon={PlusIcon}
          onClick={() => onChange([...value, defaultReminder(anchor, defaultDate)])}
        >
          Erinnerung hinzufügen
        </ActionRow>
      )}
    </ListGroup>
  );
}
