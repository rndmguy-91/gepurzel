import { localDateTime, shiftDay, weekdayName } from '@gepurzel/shared';

const dayMonth = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'short' });
export const shortDay = (day: string) => dayMonth.format(localDateTime(day));

/** Überschrift: „21. – 27. Dez.“, über den Monatswechsel „28. Dez. – 3. Jan.“ */
export const rangeTitle = (from: string, to: string): string =>
  `${from.slice(0, 7) === to.slice(0, 7) ? `${Number(from.slice(8))}.` : shortDay(from)} – ${shortDay(to)}`;

/** „Montag · 21.12.“ */
export const dayTitle = (day: string): string =>
  `${weekdayName(day)} · ${Number(day.slice(8))}.${Number(day.slice(5, 7))}.`;

/** „Di, Do, Fr“ */
export const dayList = (days: readonly string[]): string =>
  days.map((d) => weekdayName(d).slice(0, 2)).join(', ');

export function daysBetween(from: string, to: string, max = 14): string[] {
  const days: string[] = [];
  for (let d = from; d <= to && days.length < max; d = shiftDay(d, 1)) days.push(d);
  return days;
}
