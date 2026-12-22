import { CalendarBlankIcon } from '@phosphor-icons/react';
import type { CalendarEventDto, Member, TimelineItem, TodoDto } from '@gepurzel/shared';
import { AvatarStack } from '../components/Avatar';
import { formatTime } from '../lib/dates';
import { TodoRow } from '../todos/TodoRow';

function timeLabel(item: TimelineItem): string {
  if (item.entry.allDay) return 'ganztags';
  return formatTime.format(item.entry.start);
}

/**
 * Tagesablauf: heutige Termine und Aufgaben mit Uhrzeit in einer chronologischen Liste.
 * Aufgaben haben ein Häkchen, Termine nicht. Laufendes ist markiert; eine Aufgabe, deren
 * Zeitraum vorbei ist, bleibt offen sichtbar und bietet Schnellaktionen an.
 */
export function Timeline({
  items,
  members,
  events,
  onOpenEvent,
  onOpenTask,
}: {
  items: TimelineItem[];
  members?: Member[];
  events: CalendarEventDto[];
  onOpenEvent: (event: CalendarEventDto) => void;
  onOpenTask: (task: TodoDto) => void;
}) {
  return (
    <ol className="timeline">
      {items.map((item) => {
        const { entry } = item;
        const state = item.running ? 'running' : item.missed ? 'missed' : '';
        return (
          <li key={entry.key} className={['timeline-item', state].filter(Boolean).join(' ')}>
            <span className="timeline-time">
              {timeLabel(item)}
              {item.running && <small>jetzt</small>}
            </span>
            {item.task ? (
              <TodoRow
                todo={item.task}
                members={members}
                onOpen={onOpenTask}
                reason={item.overdue ? 'overdue' : item.missed ? 'missed' : undefined}
                quickActions={item.missed}
                hint={entry.occupies ? `bis ${formatTime.format(entry.end)}` : undefined}
                showSchedule={false}
              />
            ) : (
              <button
                type="button"
                className="list-row timeline-event"
                onClick={() => {
                  const event = events.find((e) => e.id === entry.id);
                  if (event) onOpenEvent(event);
                }}
              >
                <span className="timeline-event-icon" aria-hidden>
                  <CalendarBlankIcon className="icon-md" />
                </span>
                <span className="list-row-text">
                  <span className="todo-title">{entry.title}</span>
                  {!entry.allDay && (
                    <small>
                      {item.running ? 'läuft bis ' : 'bis '}
                      {formatTime.format(entry.end)}
                    </small>
                  )}
                </span>
                <AvatarStack personIds={entry.personIds} members={members} />
              </button>
            )}
          </li>
        );
      })}
    </ol>
  );
}
