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
import { ActionRow, FormGroup, ListGroup } from '../components/List';
import { PeopleOptions } from '../components/PeopleOptions';
import { reminderToInput } from '../components/ReminderEditor';
import { ReminderDetail } from '../components/ReminderPages';
import { EntryHeader, Sheet } from '../components/Sheet';
import { TitleInput } from '../components/TitleInput';
import { useDeleteReminder, useMembers, useSaveReminder } from '../data/hooks';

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
    <Sheet
      title={reminder ? 'Erinnerung' : 'Neue Erinnerung'}
      open={open}
      onClose={onClose}
      ownHeader
    >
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
  const members = useMembers();
  const [people, setPeople] = useState<string[]>(reminder?.personIds ?? []);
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
      // Mit Bezug gelten die Personen des Termins bzw. der Aufgabe
      ...(linked ? {} : { personIds: people }),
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
      <EntryHeader
        title={reminder ? 'Erinnerung' : 'Neue Erinnerung'}
        saveLabel={reminder ? 'Speichern' : 'Erinnerung anlegen'}
        disabled={save.isPending}
        onClose={onDone}
      />
      <div>
        <ListGroup>
          <TitleInput
            label="Text"
            placeholder={linked ? anchor.title : 'z. B. Rechnung bezahlen'}
            value={text}
            onChange={setText}
            autoFocus={!reminder}
          />
        </ListGroup>
        {linked && (
          <p className="form-hint">
            Gehört zu {anchorLabel} „{anchor.title}“{anchor.done ? ' (erledigt)' : ''}
          </p>
        )}
      </div>

      <ReminderDetail
        required
        showText={false}
        anchor={linked ? (anchor.allDay ? 'day' : 'timed') : 'none'}
        defaultDate={rule.date ?? localIsoDate(new Date())}
        value={rule}
        onChange={(next) => next && setRule(next)}
      />

      {!linked && (
        <FormGroup label="Für wen?">
          <PeopleOptions
            label="Für wen?"
            members={members.data}
            value={people}
            onChange={setPeople}
          />
        </FormGroup>
      )}

      <FormGroup label="Farbe">
        <div className="card">
          <ColorSwatches value={color} onChange={setColor} />
        </div>
      </FormGroup>

      <FormError error={validationError ?? save.error ?? remove.error} />
      {reminder && (
        <ListGroup>
          <ActionRow
            centered
            disabled={remove.isPending}
            onClick={() =>
              confirmDelete
                ? remove.mutate(reminder.id, { onSuccess: onDone })
                : setConfirmDelete(true)
            }
          >
            {confirmDelete ? 'Wirklich löschen?' : 'Löschen'}
          </ActionRow>
        </ListGroup>
      )}
    </form>
  );
}
