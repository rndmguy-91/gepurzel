import {
  addIsoDays,
  currentSlot,
  localDateTime,
  localIsoDate,
  minuteToTime,
  type TaskSchedule,
  type TodoDto,
} from '@gepurzel/shared';
import { formatShortDate } from '../lib/dates';

const weekdayDate = new Intl.DateTimeFormat('de-DE', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
});

/** „Heute“, „Morgen“, „Gestern“ oder „Mo., 28. Dez.“ für einen Kalendertag */
export function dayLabel(day: string, today = localIsoDate(new Date())): string {
  if (day === today) return 'Heute';
  if (day === addIsoDays(today, 1)) return 'Morgen';
  if (day === addIsoDays(today, -1)) return 'Gestern';
  return weekdayDate.format(localDateTime(day));
}

/** „14:00–16:00“ bzw. „14:00“ */
export function timeRangeLabel(startMinute: number, durationMinutes: number | null): string {
  if (durationMinutes === null) return minuteToTime(startMinute);
  return `${minuteToTime(startMinute)}–${minuteToTime(startMinute + durationMinutes)}`;
}

/** Planung kurz: „Heute 14:00–16:00“, „Morgen“, null wenn nicht eingeplant */
export function scheduleLabel(schedule: TaskSchedule, today?: string): string | null {
  if (!schedule.plannedDate) return null;
  const day = dayLabel(schedule.plannedDate, today);
  if (schedule.startMinute === null) return day;
  return `${day} ${timeRangeLabel(schedule.startMinute, schedule.durationMinutes)}`;
}

/** Fälligkeit kurz: „fällig heute“, „fällig 15. Jan.“ */
export function dueLabel(task: Pick<TodoDto, 'dueDate'>, today = localIsoDate(new Date())) {
  if (!task.dueDate) return null;
  if (task.dueDate === today) return 'fällig heute';
  if (task.dueDate === addIsoDays(today, 1)) return 'fällig morgen';
  return `fällig ${formatShortDate.format(localDateTime(task.dueDate))}`;
}

/** Planung der Aufgabe für die Zeile: der maßgebliche Termin (der nächste, sonst der letzte) */
export const currentSchedule = (task: TodoDto, today: string): TaskSchedule =>
  currentSlot(task, today) ?? { plannedDate: null, startMinute: null, durationMinutes: null };

/** Nächste volle Stunde (heute) bzw. 9 Uhr (andere Tage) als Vorschlag für eine Uhrzeit */
export function suggestedStart(day: string, now = new Date()): number {
  if (day !== localIsoDate(now)) return 9 * 60;
  return Math.min(now.getHours() + 1, 23) * 60;
}
