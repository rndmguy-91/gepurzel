import { useState, type FormEvent } from 'react';
import {
  localIsoDate,
  reminderCreateSchema,
  reminderUpdateSchema,
  type ReminderDto,
  type ReminderInput,
  type TodoColor,
} from '@gepurzel/shared';
import { ColorSwatches } from '../components/ColorSwatches';
import { FormError } from '../components/FormError';
import { ReminderEditor, reminderToInput } from '../components/ReminderEditor';
import { Sheet } from '../components/Sheet';
import { useDeleteReminder, useSaveReminder } from '../data/hooks';
import { plainLabel } from '../lib/noAutofill';

/**
 * Eine Erinnerung anlegen oder bearbeiten (Bereich Erinnerungen). Eigenständig: Text und
 * fester Tag, optional mit Uhrzeit. Zu einem Termin bzw. einer Aufgabe: Vorlauf wie im
 * Dialog des Termins.
 */
export function ReminderSheet({
  open,
  reminder,
  onClose,
}: {
  open: boolean;
  reminder: ReminderDto | null;
  onClose: () => void;
}) {
  return (
    <Sheet title={reminder ? 'Erinnerung' : 'Neue Erinnerung'} open={open} onClose={onClose}>
      {open && <ReminderForm key={reminder?.id ?? 'neu'} reminder={reminder} onDone={onClose} />}
    </Sheet>
  );
}

function ReminderForm({ reminder, onDone }: { reminder: ReminderDto | null; onDone: () => void }) {
  const save = useSaveReminder();
  const remove = useDeleteReminder();
  const anchor = reminder?.anchor;
  const linked = anchor !== undefined && anchor.type !== 'none';

  const [rule, setRule] = useState<ReminderInput>(() =>
    reminder
      ? reminderToInput(reminder)
      : { kind: 'ABSOLUTE', date: localIsoDate(new Date()), atMinute: null },
  );
  const [text, setText] = useState(reminder?.text ?? '');
  const [color, setColor] = useState<TodoColor | null>(reminder?.color ?? null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [validationError, setValidationError] = useState<Error | null>(null);

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    const fields = {
      kind: rule.kind,
      offsetMinutes: rule.offsetMinutes ?? null,
      offsetDays: rule.offsetDays ?? null,
      date: rule.date ?? null,
      atMinute: rule.atMinute ?? null,
      text: text.trim() || null,
      color,
    };
    const parsed = reminder
      ? reminderUpdateSchema.safeParse(fields)
      : reminderCreateSchema.safeParse(fields);
    if (!parsed.success) {
      setValidationError(new Error(parsed.error.issues[0]?.message));
      return;
    }
    setValidationError(null);
    save.mutate({ id: reminder?.id, input: parsed.data }, { onSuccess: onDone });
  }

  const anchorLabel = anchor?.type === 'event' ? 'Termin' : 'Aufgabe';

  return (
    <form onSubmit={onSubmit} noValidate autoComplete="off">
      {linked && (
        <p className="hint">
          Gehört zu {anchorLabel} „{anchor.title}“{anchor.done ? ' (erledigt)' : ''}
        </p>
      )}
      <label className="field">
        <span>{plainLabel('Text')}</span>
        <input
          autoComplete="off"
          value={text}
          maxLength={200}
          placeholder={linked ? anchor.title : 'z. B. Rechnung bezahlen'}
          onChange={(e) => setText(e.target.value)}
          data-autofocus={!reminder || undefined}
          enterKeyHint="done"
        />
      </label>

      <ReminderEditor
        single
        showText={false}
        anchor={linked ? (anchor.allDay ? 'day' : 'timed') : 'none'}
        defaultDate={rule.date ?? localIsoDate(new Date())}
        value={[rule]}
        onChange={(next) => next[0] && setRule(next[0])}
      />

      <div className="field">
        <span>Farbe</span>
        <ColorSwatches value={color} onChange={setColor} />
      </div>

      <FormError error={validationError ?? save.error ?? remove.error} />
      <button className="button block" type="submit" disabled={save.isPending}>
        {reminder ? 'Speichern' : 'Erinnerung anlegen'}
      </button>
      {reminder && (
        <>
          <button
            className={confirmDelete ? 'button danger block' : 'button secondary block'}
            type="button"
            disabled={remove.isPending}
            onClick={() =>
              confirmDelete
                ? remove.mutate(reminder.id, { onSuccess: onDone })
                : setConfirmDelete(true)
            }
          >
            {confirmDelete ? 'Wirklich löschen?' : 'Erinnerung löschen'}
          </button>
        </>
      )}
    </form>
  );
}
