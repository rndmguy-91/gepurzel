/** Datumshilfen. Alle Funktionen arbeiten in der lokalen Zeitzone des Geräts. */

export const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
export const addDays = (d: Date, days: number) =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate() + days);
export const addMonths = (d: Date, months: number) =>
  new Date(d.getFullYear(), d.getMonth() + months, 1);
export const startOfMonth = (d: Date) => new Date(d.getFullYear(), d.getMonth(), 1);
export const startOfYear = (d: Date) => new Date(d.getFullYear(), 0, 1);

/** Wochenbeginn Montag */
export function startOfWeek(d: Date): Date {
  const day = (d.getDay() + 6) % 7;
  return addDays(d, -day);
}

export const isSameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();
export const isSameMonth = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth();

/** YYYY-MM-DD in lokaler Zeit */
export function toIsoDate(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function fromIsoDate(day: string): Date {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  return new Date(y, m - 1, d);
}

/** Wert für <input type="time"> */
export function toTimeInput(d: Date): string {
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** Tage eines Monatsrasters (volle Wochen, Montag bis Sonntag). */
export function monthGrid(month: Date): Date[] {
  const first = startOfWeek(startOfMonth(month));
  const last = addDays(startOfWeek(new Date(month.getFullYear(), month.getMonth() + 1, 0)), 6);
  const days: Date[] = [];
  for (let d = first; d <= last; d = addDays(d, 1)) days.push(d);
  return days;
}

export const formatTime = new Intl.DateTimeFormat('de-DE', { hour: '2-digit', minute: '2-digit' });
export const formatWeekday = new Intl.DateTimeFormat('de-DE', { weekday: 'short' });
export const formatLongDay = new Intl.DateTimeFormat('de-DE', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});
export const formatMonth = new Intl.DateTimeFormat('de-DE', { month: 'long', year: 'numeric' });
export const formatMonthShort = new Intl.DateTimeFormat('de-DE', { month: 'long' });
export const formatShortDate = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'short' });

export const WEEKDAYS_SHORT = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];

/** "Heute", "Morgen", "Gestern" oder kurzes Datum */
export function relativeDayLabel(day: Date, today = new Date()): string {
  const diff = Math.round((startOfDay(day).getTime() - startOfDay(today).getTime()) / 86_400_000);
  if (diff === 0) return 'Heute';
  if (diff === 1) return 'Morgen';
  if (diff === -1) return 'Gestern';
  return formatShortDate.format(day);
}
