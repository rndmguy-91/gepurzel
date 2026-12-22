import { BellIcon, PlusIcon, XIcon } from '@phosphor-icons/react';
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
import { TimeInput } from './TimeInput';

/**
 * Worauf sich die Erinnerungen beziehen:
 * - 'timed': Zeitpunkt mit Uhrzeit (alle Voreinstellungen, auch Minuten)
 * - 'day': ganzer Tag (nur Tage, optional mit Uhrzeit)
 * - 'none': kein Zeitpunkt (nur ein fester Tag)
 */
export type ReminderAnchorKind = 'timed' | 'day' | 'none';

const CUSTOM = 'custom';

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
 * Wiederverwendbare Liste von Erinnerungen (Termin, Aufgabe, Import): je Erinnerung eine
 * Auswahl wie in üblichen Kalendern („15 Min. vorher“, „1 Tag vorher“ …) oder ein fester Tag,
 * bei Tagen optional mit Uhrzeit (leer = ganzer Tag) und ein eigener Text.
 * Ohne Erinnerung steht nur „Erinnerung hinzufügen“ da (= keine Erinnerung).
 * `single`: genau eine Erinnerung bearbeiten (ohne Überschrift, Hinzufügen und Entfernen).
 * `slotLabels`: mehrere Termine – je Erinnerung „Gilt für“ (alle oder ein Termin, `slotIndex`).
 * `hideLabel`: ohne Überschrift (z. B. im Kasten „Erinnerung“, der sie schon trägt).
 */
export function ReminderEditor({
  value,
  onChange,
  anchor,
  defaultDate = localIsoDate(new Date()),
  showText = true,
  textPlaceholder = 'Eigener Text (optional)',
  single = false,
  slotLabels = [],
  hideLabel = false,
}: {
  value: ReminderInput[];
  onChange: (value: ReminderInput[]) => void;
  anchor: ReminderAnchorKind;
  defaultDate?: string;
  showText?: boolean;
  textPlaceholder?: string;
  single?: boolean;
  slotLabels?: string[];
  hideLabel?: boolean;
}) {
  const presets = REMINDER_PRESETS.filter((p) => anchor === 'timed' || !p.timedOnly);
  const set = (index: number, next: ReminderInput) =>
    onChange(value.map((r, i) => (i === index ? next : r)));

  function choose(index: number, current: ReminderInput, key: string) {
    if (key === CUSTOM) {
      set(index, {
        ...current,
        kind: 'ABSOLUTE',
        offsetMinutes: null,
        offsetDays: null,
        date: current.date ?? defaultDate,
      });
      return;
    }
    const preset = presets.find((p) => p.key === key);
    if (!preset) return;
    set(index, {
      ...current,
      kind: 'RELATIVE',
      ...preset.rule,
      date: null,
      // Uhrzeit gibt es nur bei Erinnerungen in Tagen
      atMinute: preset.rule.offsetDays != null ? (current.atMinute ?? null) : null,
    });
  }

  return (
    <div className={single ? 'reminder-editor single' : 'reminder-editor'}>
      {!single && !hideLabel && (
        <span className="reminder-editor-label">
          <BellIcon className="icon-sm" aria-hidden /> Erinnerungen
        </span>
      )}
      {value.map((r, i) => {
        const preset = reminderPreset(r);
        // Minuten-Vorlauf, der nicht (mehr) passt, z. B. nach „Ganztägig“: als Tage zeigen
        const key =
          r.kind === 'ABSOLUTE' ? CUSTOM : preset && presets.includes(preset) ? preset.key : '';
        const dayBased = r.kind === 'RELATIVE' && r.offsetDays != null;
        return (
          <div key={r.id ?? i} className="reminder-item">
            <div className="reminder-item-row">
              {anchor !== 'none' ? (
                <select
                  aria-label={`Erinnerung ${i + 1}: wann?`}
                  value={key}
                  onChange={(e) => choose(i, r, e.target.value)}
                >
                  {key === '' && <option value="">Eigener Vorlauf</option>}
                  {presets.map((p) => (
                    <option key={p.key} value={p.key}>
                      {p.label}
                    </option>
                  ))}
                  <option value={CUSTOM}>Benutzerdefiniert (Datum)</option>
                </select>
              ) : (
                <span className="reminder-item-title">Am festen Tag</span>
              )}
              {!single && (
                <button
                  type="button"
                  className="icon-button"
                  aria-label={`Erinnerung ${i + 1} entfernen`}
                  onClick={() => onChange(value.filter((_, j) => j !== i))}
                >
                  <XIcon className="icon-sm" aria-hidden />
                </button>
              )}
            </div>

            {slotLabels.length > 1 && r.kind === 'RELATIVE' && (
              <select
                aria-label={`Erinnerung ${i + 1}: gilt für`}
                value={r.slotIndex ?? 'all'}
                onChange={(e) =>
                  set(i, {
                    ...r,
                    slotIndex: e.target.value === 'all' ? null : Number(e.target.value),
                  })
                }
              >
                <option value="all">Für jeden Termin</option>
                {slotLabels.map((label, index) => (
                  <option key={index} value={index}>
                    Nur {label}
                  </option>
                ))}
              </select>
            )}

            {r.kind === 'ABSOLUTE' ? (
              <div className="field-pair">
                <label className="field">
                  <span>Datum</span>
                  <input
                    type="date"
                    value={r.date ?? defaultDate}
                    onChange={(e) => e.target.value && set(i, { ...r, date: e.target.value })}
                  />
                </label>
                <TimeInput
                  label="Uhrzeit"
                  value={r.atMinute != null ? minuteToTime(r.atMinute) : ''}
                  onChange={(time) => set(i, { ...r, atMinute: timeToMinute(time) })}
                />
              </div>
            ) : (
              dayBased && (
                <TimeInput
                  label="Uhrzeit (leer = ganzer Tag)"
                  value={r.atMinute != null ? minuteToTime(r.atMinute) : ''}
                  onChange={(time) => set(i, { ...r, atMinute: timeToMinute(time) })}
                />
              )
            )}

            {showText && (
              <input
                className="reminder-text"
                autoComplete="off"
                aria-label={`Erinnerung ${i + 1}: eigener Text`}
                placeholder={textPlaceholder}
                value={r.text ?? ''}
                maxLength={200}
                onChange={(e) => set(i, { ...r, text: e.target.value || null })}
              />
            )}
          </div>
        );
      })}
      {!single && value.length < MAX_REMINDERS && (
        <button
          type="button"
          className="reminder-add"
          onClick={() => onChange([...value, defaultReminder(anchor, defaultDate)])}
        >
          <PlusIcon className="icon-sm" weight="bold" aria-hidden /> Erinnerung hinzufügen
        </button>
      )}
    </div>
  );
}
