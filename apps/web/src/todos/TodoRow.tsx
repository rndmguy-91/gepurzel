import { useState, type ReactNode } from 'react';
import {
  CalendarBlankIcon,
  CalendarPlusIcon,
  ClockCounterClockwiseIcon,
  DotsThreeIcon,
  SparkleIcon,
  WarningCircleIcon,
} from '@phosphor-icons/react';
import {
  addIsoDays,
  currentSlot,
  localIsoDate,
  type Member,
  type TodayReason,
  type TodoDto,
} from '@gepurzel/shared';
import { AvatarStack } from '../components/Avatar';
import { Checkbox } from '../components/Checkbox';
import { ListRow } from '../components/List';
import { Menu } from '../components/Menu';
import { usePatchTodo, useToggleTodo } from '../data/hooks';
import { currentSchedule, dueLabel, scheduleLabel } from './schedule';
import { ScheduleSheet } from './SchedulePicker';

/** Hinweis, ob eine Aufgabe überfällig oder ihre Planung verpasst ist */
function statusOf(task: TodoDto, today: string): 'overdue' | 'missed' | null {
  if (task.done) return null;
  if (task.dueDate !== null && task.dueDate < today) return 'overdue';
  const slot = currentSlot(task, today);
  if (slot !== null && slot.plannedDate < today) return 'missed';
  return null;
}

/**
 * Eine Aufgabe als Zeile: Abhaken, Titel mit Planung und Fälligkeit, zuständige Personen
 * und rechts „Einplanen“. Mit `quickActions` (z. B. verpasste Aufgaben auf der Startseite)
 * stattdessen ein Menü: Erledigen, Neu planen, Auf morgen, Planung entfernen.
 */
export function TodoRow({
  todo,
  members,
  onOpen,
  hint,
  reason,
  quickActions = false,
  showSchedule = true,
  overline,
  running = false,
}: {
  todo: TodoDto;
  members?: Member[];
  onOpen: (todo: TodoDto) => void;
  /** Zusätzliche Erklärung, z. B. warum etwas vorgeschlagen wird */
  hint?: string;
  /** Warum die Aufgabe auf der Startseite steht */
  reason?: TodayReason;
  quickActions?: boolean;
  /** Planung in der Zeile anzeigen (im Tagesablauf steht die Zeit schon darüber) */
  showSchedule?: boolean;
  /** Zeile darüber, z. B. die Uhrzeit im Tagesablauf */
  overline?: ReactNode;
  /** Läuft gerade */
  running?: boolean;
}) {
  const toggle = useToggleTodo();
  const patch = usePatchTodo();
  const [scheduling, setScheduling] = useState(false);
  const today = localIsoDate(new Date());
  const status = reason === 'overdue' || reason === 'missed' ? reason : statusOf(todo, today);
  const doneBy = todo.done ? members?.find((m) => m.id === todo.doneById) : undefined;

  const meta = [
    hint,
    showSchedule ? scheduleLabel(currentSchedule(todo, today), today) : null,
    dueLabel(todo, today),
    doneBy ? `erledigt von ${doneBy.displayName}` : null,
  ].filter(Boolean);

  return (
    <>
      <ListRow
        className={running ? 'running' : undefined}
        done={todo.done}
        overline={overline}
        leading={
          <Checkbox
            checked={todo.done}
            label={todo.done ? `${todo.title} wieder öffnen` : `${todo.title} erledigt`}
            onChange={(done) => toggle.mutate({ id: todo.id, done })}
          />
        }
        leadingSize="check"
        label={
          <>
            {todo.kind === 'REMINDER' && (
              <span
                className="color-dot"
                data-color={todo.color ?? 'none'}
                role="img"
                aria-label="Erinnerung"
              />
            )}
            {todo.title}
            {todo.source === 'AI' && (
              <SparkleIcon className="icon-xs ai-mark" aria-label="Von der KI" />
            )}
          </>
        }
        detail={
          (status || meta.length > 0) && (
            <>
              {status === 'overdue' && (
                <span className="status-overdue">
                  <WarningCircleIcon className="icon-xs" weight="fill" aria-hidden /> Überfällig
                </span>
              )}
              {status === 'missed' && (
                <span>
                  <ClockCounterClockwiseIcon className="icon-xs" aria-hidden /> Verpasst
                </span>
              )}
              {status && meta.length > 0 && ' · '}
              {meta.join(' · ')}
            </>
          )
        }
        value={<AvatarStack personIds={todo.assigneeIds} members={members} />}
        actions={
          !todo.done &&
          (quickActions ? (
            <Menu
              label={`Aktionen für ${todo.title}`}
              triggerClassName="icon-button compact"
              trigger={<DotsThreeIcon className="icon-md" weight="bold" aria-hidden />}
              actions={[
                { label: 'Erledigen', onSelect: () => toggle.mutate({ id: todo.id, done: true }) },
                { label: 'Neu planen', onSelect: () => setScheduling(true) },
                {
                  label: 'Auf morgen verschieben',
                  // Der maßgebliche Termin wandert auf morgen; Uhrzeit und Dauer bleiben
                  onSelect: () => {
                    const slot = currentSlot(todo, today);
                    const tomorrow = {
                      plannedDate: addIsoDays(today, 1),
                      startMinute: null,
                      durationMinutes: null,
                    };
                    patch.mutate({
                      id: todo.id,
                      patch: {
                        slots: slot
                          ? todo.slots.map((s) =>
                              s === slot ? { ...s, plannedDate: tomorrow.plannedDate } : s,
                            )
                          : [tomorrow],
                      },
                    });
                  },
                },
                ...(todo.slots.length
                  ? [
                      {
                        label: 'Planung entfernen',
                        onSelect: () => patch.mutate({ id: todo.id, patch: { slots: [] } }),
                      },
                    ]
                  : []),
              ]}
            />
          ) : (
            // Ohne Termin: Kalender mit Plus (einplanen). Mit Terminen: Kalender mit deren Zahl
            <button
              type="button"
              className="icon-button compact"
              aria-label={
                todo.slots.length
                  ? `Termine von ${todo.title}: ${todo.slots.length}`
                  : `${todo.title} einplanen`
              }
              title={todo.slots.length ? 'Termine' : 'Einplanen'}
              onClick={() => setScheduling(true)}
            >
              {todo.slots.length ? (
                <>
                  <CalendarBlankIcon className="icon-md" aria-hidden />
                  <span className="slot-badge" aria-hidden>
                    {todo.slots.length}
                  </span>
                </>
              ) : (
                <CalendarPlusIcon className="icon-md" aria-hidden />
              )}
            </button>
          ))
        }
        onClick={() => onOpen(todo)}
      />
      <ScheduleSheet open={scheduling} task={todo} onClose={() => setScheduling(false)} />
    </>
  );
}
