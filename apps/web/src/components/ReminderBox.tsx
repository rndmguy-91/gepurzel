import { useState } from 'react';
import { reminderRuleLabel, type ReminderInput } from '@gepurzel/shared';
import { ReminderEditor, defaultReminder, type ReminderAnchorKind } from './ReminderEditor';
import { ToggleBox } from './ToggleBox';

/**
 * Kasten „Erinnerung“ mit Schalter, wie „Termin“ und „Aufgabe“: an = eine oder mehrere
 * Erinnerungen. Mit Termin beziehen sie sich auf ihn (z. B. „1 Tag vorher“), ohne Termin
 * gelten sie an einem festen Tag. Aus nimmt alle weg; wieder an stellt die letzten her.
 */
export function ReminderBox({
  value,
  onChange,
  anchor,
  defaultDate,
  slotLabels,
}: {
  value: ReminderInput[];
  onChange: (value: ReminderInput[]) => void;
  anchor: ReminderAnchorKind;
  defaultDate?: string;
  slotLabels?: string[];
}) {
  const [last, setLast] = useState<ReminderInput[]>(value);
  const on = value.length > 0;
  const change = (next: ReminderInput[]) => {
    if (next.length) setLast(next);
    onChange(next);
  };
  const summary = on
    ? value.length === 1
      ? reminderRuleLabel(value[0]!)
      : `${value.length} Erinnerungen`
    : null;

  return (
    <ToggleBox
      title="Erinnerung"
      summary={summary}
      on={on}
      onToggle={(next) =>
        change(
          next
            ? last.length
              ? last
              : [defaultReminder(anchor, defaultDate ?? new Date().toISOString().slice(0, 10))]
            : [],
        )
      }
    >
      <ReminderEditor
        hideLabel
        anchor={anchor}
        defaultDate={defaultDate}
        slotLabels={slotLabels}
        // Aus: die letzten bleiben (unsichtbar) stehen, damit das Zuklappen weich läuft
        value={on ? value : last}
        onChange={change}
      />
    </ToggleBox>
  );
}
