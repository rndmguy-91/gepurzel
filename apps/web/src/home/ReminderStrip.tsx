import { BellRingingIcon, CheckIcon } from '@phosphor-icons/react';
import { reminderColor, reminderTitle, type ReminderDto } from '@gepurzel/shared';
import { AvatarStack } from '../components/Avatar';
import { useMembers, useToggleTodo } from '../data/hooks';
import { reminderHint } from '../lib/reminders';

/**
 * Fällige Erinnerungen als farbige Karten, waagerecht scrollbar – egal ob von einem Termin,
 * einer Aufgabe, einem Import oder eigenständig. Die Farbe trägt Information (z. B. welche
 * Mülltonne). Antippen öffnet Termin, Aufgabe bzw. Erinnerung; die Karte bleibt stehen.
 * Nur bei Aufgaben gibt es ein Häkchen: es erledigt die Aufgabe, die Karte bleibt abgehakt
 * sichtbar, bis ihr Tag vorbei ist (siehe activeReminders).
 */
export function ReminderStrip({
  reminders,
  now,
  onOpen,
}: {
  reminders: ReminderDto[];
  now: Date;
  onOpen: (reminder: ReminderDto) => void;
}) {
  const toggle = useToggleTodo();
  const members = useMembers();
  if (reminders.length === 0) return null;

  return (
    <section className="reminder-strip" aria-label="Wichtige Erinnerungen">
      {reminders.map((r) => {
        const title = reminderTitle(r);
        const task = r.anchor.type === 'task' && r.anchor.id ? r.anchor.id : null;
        const done = task !== null && r.anchor.done;
        return (
          <article
            key={r.id}
            className={done ? 'reminder-card done' : 'reminder-card'}
            data-color={reminderColor(r) ?? 'none'}
          >
            <button type="button" className="reminder-body" onClick={() => onOpen(r)}>
              <BellRingingIcon className="icon-sm" weight="fill" aria-hidden />
              <strong>{title}</strong>
              <small>
                {[
                  done ? 'Erledigt' : reminderHint(r, now),
                  r.text && r.anchor.type !== 'none' ? r.anchor.title : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </small>
            </button>
            {/* Eigenständig und nur für einzelne Personen: zeigen, für wen */}
            {r.anchor.type === 'none' && r.personIds.length > 0 && (
              <span className="reminder-people">
                <AvatarStack personIds={r.personIds} members={members.data} />
              </span>
            )}
            {task && (
              <button
                type="button"
                role="checkbox"
                aria-checked={done}
                className="reminder-done"
                aria-label={done ? `${title} wieder öffnen` : `${title} erledigt`}
                onClick={() => toggle.mutate({ id: task, done: !done })}
              >
                {done && <CheckIcon className="icon-sm" weight="bold" aria-hidden />}
              </button>
            )}
          </article>
        );
      })}
    </section>
  );
}
