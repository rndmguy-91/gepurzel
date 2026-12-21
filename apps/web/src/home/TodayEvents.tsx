import type { CSSProperties } from 'react';
import { Link } from 'react-router';
import { CaretRightIcon } from '@phosphor-icons/react';
import type { CalendarEventDto, Me, Member } from '@gepurzel/shared';
import { formatTime } from '../lib/dates';
import { useNow } from '../lib/useNow';

const MAX_ROWS = 5;

/**
 * Kompakte Tagesübersicht für Home: eine Spalte pro Person, gemeinsame Termine
 * über beide Spalten. Der jeweils nächste Termin ist hervorgehoben.
 */
export function TodayEvents({
  me,
  members,
  events,
}: {
  me: Me;
  members: Member[];
  events: CalendarEventDto[];
}) {
  const now = useNow().getTime();
  const people = [...members].sort(
    (a, b) => Number(b.id === me.user.id) - Number(a.id === me.user.id),
  );
  const ids = people.map((p) => p.id);
  const upcoming = events
    .filter((e) => new Date(e.endsAt).getTime() > now)
    .sort((a, b) => Number(b.allDay) - Number(a.allDay) || a.startsAt.localeCompare(b.startsAt));

  // Je Person den nächsten Termin mit Uhrzeit markieren
  const nextIds = new Set<string>();
  for (const id of ids) {
    const next = upcoming.find((e) => !e.allDay && e.participantIds.includes(id));
    if (next) nextIds.add(next.id);
  }

  const rows = upcoming.slice(0, MAX_ROWS);
  const hidden = upcoming.length - rows.length;
  const style = { '--calendar-columns': Math.max(people.length, 1) } as CSSProperties;

  return (
    <section className="section">
      <div className="section-head">
        <h2 className="section-title">Termine heute</h2>
        <Link to="/kalender" className="section-link">
          Kalender <CaretRightIcon className="icon-sm" aria-hidden />
        </Link>
      </div>
      {rows.length === 0 ? (
        <p className="today-empty card">Heute stehen keine Termine mehr an.</p>
      ) : (
        <div className="today-events card" style={style}>
          <div className="today-row today-head">
            <span />
            {people.map((p) => (
              <span key={p.id} className="today-person">
                {p.id === me.user.id ? 'Ich' : p.displayName}
              </span>
            ))}
          </div>

          {rows.map((event) => {
            const columns = event.participantIds.map((id) => ids.indexOf(id)).filter((i) => i >= 0);
            if (columns.length === 0) return null;
            const first = Math.min(...columns);
            const last = Math.max(...columns);
            const shared = last > first;
            const running = new Date(event.startsAt).getTime() <= now;
            const isNext = nextIds.has(event.id);
            return (
              <Link key={event.id} to={`/kalender?ansicht=geteilt`} className="today-row">
                <span className="today-time">
                  {event.allDay ? 'ganztags' : formatTime.format(new Date(event.startsAt))}
                </span>
                <span
                  className={['today-event', shared ? 'shared' : '', isNext ? 'next' : ''].join(
                    ' ',
                  )}
                  style={{ gridColumn: `${first + 2} / ${last + 3}` }}
                >
                  {isNext && <small>{running ? 'Läuft gerade' : 'Als Nächstes'}</small>}
                  <strong>{event.title}</strong>
                </span>
              </Link>
            );
          })}

          {hidden > 0 && <p className="today-more">+{hidden} weitere im Kalender</p>}
        </div>
      )}
    </section>
  );
}
