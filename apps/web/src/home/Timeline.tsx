import { CalendarBlankIcon } from '@phosphor-icons/react';
import type { CalendarEventDto, Member, TimelineItem, TodoDto } from '@gepurzel/shared';
import { AvatarStack } from '../components/Avatar';
import { ListGroup, ListRow } from '../components/List';
import { addDays, formatTime, startOfDay } from '../lib/dates';
import { TodoRow } from '../todos/TodoRow';

/** „12:00–13:00 Uhr“, ohne Dauer nur der Beginn; über mehrere Tage nur der heutige Teil */
function timeLabel({ entry }: TimelineItem): string {
  if (entry.allDay) return 'ganztags';
  const today = startOfDay(new Date());
  const before = entry.start < today;
  const after = entry.end > addDays(today, 1);
  if (before && after) return 'den ganzen Tag';
  if (before) return `bis ${formatTime.format(entry.end)} Uhr`;
  if (after) return `ab ${formatTime.format(entry.start)} Uhr`;
  const start = formatTime.format(entry.start);
  return entry.occupies ? `${start}–${formatTime.format(entry.end)} Uhr` : `${start} Uhr`;
}

/**
 * Tagesablauf: heutige Termine und Aufgaben mit Uhrzeit in einer chronologischen Liste.
 * Je Eintrag oben die Zeitspanne, darunter ganz links Häkchen bzw. Symbol und der Text.
 * Aufgaben haben ein Häkchen, Termine nicht. Laufendes trägt „Jetzt“ und einen kräftigen
 * Titel; eine Aufgabe, deren Zeitraum vorbei ist, bleibt offen sichtbar und bietet
 * Schnellaktionen an.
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
    <ListGroup as="ol">
      {items.map((item) => {
        const { entry } = item;
        const time = (
          <>
            <span className={item.missed ? 'row-time missed' : 'row-time'}>{timeLabel(item)}</span>
            {item.running && <span className="badge accent">Jetzt</span>}
          </>
        );
        return (
          <li key={entry.key}>
            {item.task ? (
              <TodoRow
                todo={item.task}
                members={members}
                onOpen={onOpenTask}
                overline={time}
                running={item.running}
                reason={item.overdue ? 'overdue' : item.missed ? 'missed' : undefined}
                quickActions={item.missed}
                showSchedule={false}
              />
            ) : (
              <ListRow
                className={item.running ? 'running' : undefined}
                overline={time}
                icon={CalendarBlankIcon}
                label={entry.title}
                value={<AvatarStack personIds={entry.personIds} members={members} />}
                chevron={false}
                onClick={() => {
                  const event = events.find((e) => e.id === entry.id);
                  if (event) onOpenEvent(event);
                }}
              />
            )}
          </li>
        );
      })}
    </ListGroup>
  );
}
