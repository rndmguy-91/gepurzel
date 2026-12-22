import { useState, type FormEvent } from 'react';
import { GoogleLogoIcon } from '@phosphor-icons/react';
import { calendarEventInputSchema, type CalendarEventDto, type Me } from '@gepurzel/shared';
import { FormError } from '../components/FormError';
import { Sheet } from '../components/Sheet';
import { useDeleteEvent, useGoogleStatus, useMembers, useSaveEvent } from '../data/hooks';
import { addDays, fromIsoDate, toIsoDate, toTimeInput } from '../lib/dates';
import { EventTasks } from './EventTasks';

/** Neuen Termin anlegen oder bestehenden bearbeiten. */
export function EventSheet({
  open,
  me,
  event,
  defaultDay,
  onClose,
}: {
  open: boolean;
  me: Me;
  event?: CalendarEventDto | null;
  defaultDay: Date;
  onClose: () => void;
}) {
  return (
    <Sheet title={event ? 'Termin bearbeiten' : 'Neuer Termin'} open={open} onClose={onClose}>
      <EventForm
        key={event?.id ?? `neu-${defaultDay.toDateString()}`}
        me={me}
        event={event ?? null}
        defaultDay={defaultDay}
        onDone={onClose}
      />
    </Sheet>
  );
}

function defaultStart(day: Date): Date {
  const now = new Date();
  const start = new Date(day);
  // Heute: nächste volle Stunde, sonst 9 Uhr
  start.setHours(toIsoDate(day) === toIsoDate(now) ? Math.min(now.getHours() + 1, 23) : 9, 0, 0, 0);
  return start;
}

function EventForm({
  me,
  event,
  defaultDay,
  onDone,
}: {
  me: Me;
  event: CalendarEventDto | null;
  defaultDay: Date;
  onDone: () => void;
}) {
  const members = useMembers();
  const google = useGoogleStatus();
  const save = useSaveEvent();
  const remove = useDeleteEvent();

  const initialStart = event ? new Date(event.startsAt) : defaultStart(defaultDay);
  const initialEnd = event
    ? new Date(event.endsAt)
    : new Date(initialStart.getTime() + 60 * 60_000);
  // Ganztägig: Ende ist exklusiv, angezeigt wird der letzte Tag
  const initialEndDay = event?.allDay ? addDays(initialEnd, -1) : initialEnd;

  const [title, setTitle] = useState(event?.title ?? '');
  const [allDay, setAllDay] = useState(event?.allDay ?? false);
  const [date, setDate] = useState(toIsoDate(initialStart));
  const [endDate, setEndDate] = useState(toIsoDate(initialEndDay));
  const [startTime, setStartTime] = useState(toTimeInput(initialStart));
  const [endTime, setEndTime] = useState(toTimeInput(initialEnd));
  const [participants, setParticipants] = useState<string[]>(event?.participantIds ?? [me.user.id]);
  const [location, setLocation] = useState(event?.location ?? '');
  const [notes, setNotes] = useState(event?.notes ?? '');
  const [syncToGoogle, setSyncToGoogle] = useState(true);
  const [validationError, setValidationError] = useState<Error | null>(null);

  function toggleParticipant(id: string) {
    setParticipants((current) =>
      current.includes(id) ? current.filter((p) => p !== id) : [...current, id],
    );
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const startsAt = allDay ? fromIsoDate(date) : new Date(`${date}T${startTime}`);
    let endsAt = allDay ? addDays(fromIsoDate(endDate || date), 1) : new Date(`${date}T${endTime}`);
    // Ende vor Beginn (z. B. 23:00–01:00): endet am nächsten Tag
    if (!allDay && endsAt < startsAt) endsAt = addDays(endsAt, 1);
    const parsed = calendarEventInputSchema.safeParse({
      title,
      allDay,
      startsAt: startsAt.toISOString(),
      endsAt: endsAt.toISOString(),
      participantIds: participants,
      location: location || null,
      notes: notes || null,
      syncToGoogle: !event && google.data?.connected === true && syncToGoogle,
    });
    if (!parsed.success) {
      setValidationError(new Error(parsed.error.issues[0]?.message));
      return;
    }
    setValidationError(null);
    save.mutate({ id: event?.id, input: parsed.data }, { onSuccess: onDone });
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      <label className="field">
        <span>Titel</span>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          data-autofocus={!event || undefined}
        />
      </label>

      <div className="field">
        <span>Wer?</span>
        <div className="chips" role="group" aria-label="Beteiligte Personen">
          {members.data?.map((m) => (
            <button
              key={m.id}
              type="button"
              className={participants.includes(m.id) ? 'chip selected' : 'chip'}
              aria-pressed={participants.includes(m.id)}
              onClick={() => toggleParticipant(m.id)}
            >
              {m.displayName}
            </button>
          ))}
        </div>
      </div>

      <label className="toggle-row">
        <input type="checkbox" checked={allDay} onChange={(e) => setAllDay(e.target.checked)} />
        <span>Ganztägig</span>
      </label>

      {allDay ? (
        <div className="field-pair">
          <label className="field">
            <span>Von</span>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </label>
          <label className="field">
            <span>Bis</span>
            <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
          </label>
        </div>
      ) : (
        <>
          <label className="field">
            <span>Datum</span>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </label>
          <div className="field-pair">
            <label className="field">
              <span>Beginn</span>
              <input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
            </label>
            <label className="field">
              <span>Ende</span>
              <input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
            </label>
          </div>
        </>
      )}

      <label className="field">
        <span>Ort</span>
        <input value={location} onChange={(e) => setLocation(e.target.value)} />
      </label>
      <label className="field">
        <span>Notiz</span>
        <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} />
      </label>

      {event && <EventTasks eventId={event.id} />}

      {!event && google.data?.connected && (
        <label className="toggle-row">
          <input
            type="checkbox"
            checked={syncToGoogle}
            onChange={(e) => setSyncToGoogle(e.target.checked)}
          />
          <span>
            Auch in meinem Google Kalender speichern
            <small>{google.data.email}</small>
          </span>
        </label>
      )}
      {event?.source === 'google' && (
        <p className="hint">
          <GoogleLogoIcon className="icon-sm" aria-hidden />
          Mit Google Kalender verbunden. Änderungen werden dort übernommen.
        </p>
      )}

      <FormError error={validationError ?? save.error ?? remove.error} />
      <button className="button block" type="submit" disabled={save.isPending}>
        {event ? 'Speichern' : 'Termin anlegen'}
      </button>
      {event && (
        <button
          className="button secondary block"
          type="button"
          disabled={remove.isPending}
          onClick={() => remove.mutate(event.id, { onSuccess: onDone })}
        >
          Löschen
        </button>
      )}
    </form>
  );
}
