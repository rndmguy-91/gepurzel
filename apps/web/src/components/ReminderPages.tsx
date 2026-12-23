import { useRef } from 'react';
import { PlusIcon, TrashIcon } from '@phosphor-icons/react';
import {
  MAX_REMINDERS,
  minuteToTime,
  REMINDER_PRESETS,
  reminderPreset,
  reminderRuleLabel,
  timeToMinute,
  type ReminderInput,
} from '@gepurzel/shared';
import { suggestedStart, dayLabel } from '../todos/schedule';
import { DateInput } from './DateInput';
import { ActionRow, FormRow, ListGroup, ListRow, OptionRow, SwitchRow } from './List';
import { applyReminderChoice, CUSTOM, type ReminderAnchorKind } from './ReminderEditor';
import { TimeInput } from './TimeInput';

/** Kurz für die Zeile „Erinnerung“: „15 Min. vorher“, „Heute, 18:00“ */
export function reminderValue(r: ReminderInput): string {
  if (r.kind !== 'ABSOLUTE' || !r.date) return reminderRuleLabel(r);
  return r.atMinute != null ? `${dayLabel(r.date)}, ${minuteToTime(r.atMinute)}` : dayLabel(r.date);
}

/** Zusammengefasst für eine Zeile: „Keine“, „15 Min. vorher“ oder „2 Erinnerungen“ */
export function remindersValue(list: ReminderInput[]): string {
  if (list.length === 0) return 'Keine';
  return list.length === 1 ? reminderValue(list[0]!) : `${list.length} Erinnerungen`;
}

/** Mehrere Erinnerungen eines Termins als Liste; Antippen öffnet eine zum Bearbeiten */
export function ReminderList({
  value,
  onOpen,
  onAdd,
}: {
  value: ReminderInput[];
  onOpen: (index: number) => void;
  onAdd: () => void;
}) {
  return (
    <ListGroup even>
      {value.map((r, i) => (
        <ListRow
          key={r.id ?? i}
          label={reminderValue(r)}
          detail={r.text ?? undefined}
          onClick={() => onOpen(i)}
        />
      ))}
      {value.length < MAX_REMINDERS && (
        <ActionRow icon={PlusIcon} onClick={onAdd}>
          Weitere Erinnerung hinzufügen
        </ActionRow>
      )}
    </ListGroup>
  );
}

/**
 * Eine Erinnerung. Zu einem Termin: oben die Auswahl (Keine, „15 Min. vorher“ …, eigenes
 * Datum), darunter nur, was dazu passt. Ohne Bezug (`anchor` 'none', „Nur erinnern“) gleich
 * Tag und Uhrzeit.
 */
export function ReminderDetail({
  value,
  anchor,
  defaultDate,
  removable = false,
  required = false,
  showText = true,
  onChange,
  onAdd,
}: {
  /** null = keine Erinnerung */
  value: ReminderInput | null;
  anchor: ReminderAnchorKind;
  defaultDate: string;
  /** „Erinnerung entfernen“ statt der Auswahl „Keine“ */
  removable?: boolean;
  /** Genau eine Erinnerung, ohne „Keine“ und ohne Entfernen (Dialog „Erinnerung“) */
  required?: boolean;
  /** Eigener Text; der Dialog „Erinnerung“ hat dafür seinen Titel */
  showText?: boolean;
  onChange: (value: ReminderInput | null) => void;
  onAdd?: () => void;
}) {
  const presets = REMINDER_PRESETS.filter((p) => anchor === 'timed' || !p.timedOnly);
  const preset = value && reminderPreset(value);
  const custom = value?.kind === 'ABSOLUTE';
  const known = preset !== null && presets.includes(preset);
  const dayBased = value?.kind === 'RELATIVE' && value.offsetDays != null;
  const settings = useRef<HTMLElement>(null);

  function choose(key: string) {
    const next = applyReminderChoice(value ?? { kind: 'RELATIVE' }, key, defaultDate);
    // Neu gewähltes Datum: gleich mit Uhrzeit (abwählbar über „Ganzer Tag“)
    if (key === CUSTOM && !custom) next.atMinute = suggestedStart(next.date ?? defaultDate);
    onChange(next);
    // Tag und Uhrzeit stehen unter der langen Auswahl: hinscrollen
    if (key === CUSTOM) {
      requestAnimationFrame(() =>
        settings.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }),
      );
    }
  }

  const hint = !value
    ? null
    : anchor === 'none'
      ? 'Erinnert genau einmal, ohne einen Zeitraum im Kalender zu belegen.'
      : custom
        ? 'Erinnert genau einmal zu diesem Zeitpunkt, auch wenn sich der Termin verschiebt.'
        : 'Gilt nur für diesen Termin und verschiebt sich mit ihm.';

  return (
    <>
      {anchor !== 'none' && (
        <ListGroup role="radiogroup" aria-label="Wann erinnern?">
          {!removable && !required && (
            <OptionRow label="Keine" selected={value === null} onClick={() => onChange(null)} />
          )}
          {value && !custom && !known && (
            <OptionRow label={reminderRuleLabel(value)} selected onClick={() => {}} />
          )}
          {presets.map((p) => (
            <OptionRow
              key={p.key}
              label={p.label}
              selected={known && preset === p}
              onClick={() => choose(p.key)}
            />
          ))}
          <OptionRow label="Datum und Uhrzeit" selected={custom} onClick={() => choose(CUSTOM)} />
        </ListGroup>
      )}

      {value && (
        <div>
          <ListGroup ref={settings}>
            {custom && (
              <FormRow label="Datum">
                <DateInput
                  label="Datum der Erinnerung"
                  value={value.date ?? defaultDate}
                  onChange={(date) => date && onChange({ ...value, date })}
                />
              </FormRow>
            )}
            {(custom || dayBased) && (
              <SwitchRow
                label="Ganzer Tag"
                checked={value.atMinute == null}
                onChange={(on) => onChange({ ...value, atMinute: on ? null : 9 * 60 })}
              />
            )}
            {(custom || dayBased) && value.atMinute != null && (
              <FormRow label="Uhrzeit">
                <TimeInput
                  label="Uhrzeit der Erinnerung"
                  value={minuteToTime(value.atMinute)}
                  onChange={(time) => onChange({ ...value, atMinute: timeToMinute(time) })}
                />
              </FormRow>
            )}
            {showText && (
              <input
                className="list-row text-row"
                autoComplete="off"
                aria-label="Eigener Text der Erinnerung"
                placeholder="Eigener Text (optional)"
                enterKeyHint="done"
                maxLength={200}
                value={value.text ?? ''}
                onChange={(e) => onChange({ ...value, text: e.target.value || null })}
                onKeyDown={(e) => {
                  if (e.key !== 'Enter') return;
                  e.preventDefault();
                  e.currentTarget.blur();
                }}
              />
            )}
          </ListGroup>
          {hint && <p className="form-hint">{hint}</p>}
        </div>
      )}

      {(removable || onAdd) && value && (
        <ListGroup>
          {onAdd && (
            <ActionRow icon={PlusIcon} onClick={onAdd}>
              Weitere Erinnerung hinzufügen
            </ActionRow>
          )}
          {removable && (
            <ActionRow icon={TrashIcon} danger onClick={() => onChange(null)}>
              Erinnerung entfernen
            </ActionRow>
          )}
        </ListGroup>
      )}
    </>
  );
}
