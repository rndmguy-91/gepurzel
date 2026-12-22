/**
 * Umrechnung zwischen Zeitpunkten und lokaler Wanduhrzeit einer bestimmten Zeitzone
 * (Server: APP_TIMEZONE). Ohne Abhängigkeiten, über Intl; berücksichtigt Sommerzeit.
 */

/** Zeitzonen-Versatz (in ms) einer Zeitzone zu einem Zeitpunkt. */
export function timeZoneOffset(date: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(date);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  const asUtc = Date.UTC(
    get('year'),
    get('month') - 1,
    get('day'),
    get('hour'),
    get('minute'),
    get('second'),
  );
  return asUtc - date.getTime();
}

/**
 * Zeitpunkt eines Kalendertags (YYYY-MM-DD) zur Wanduhrzeit `minute` (Minuten ab 0 Uhr) in der
 * Zeitzone. Fällt die Uhrzeit in die Lücke der Zeitumstellung, gilt die Zeit danach.
 */
export function zonedDateTime(day: string, minute: number, timeZone: string): Date {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  const guess = Date.UTC(y, m - 1, d, 0, minute);
  const first = guess - timeZoneOffset(new Date(guess), timeZone);
  // zweiter Schritt für Tage mit Zeitumstellung
  return new Date(guess - timeZoneOffset(new Date(first), timeZone));
}

/** Mitternacht eines Kalendertags in der Zeitzone */
export function zonedMidnight(day: string, timeZone: string): Date {
  return zonedDateTime(day, 0, timeZone);
}

/** Kalendertag (YYYY-MM-DD) eines Zeitpunkts in der Zeitzone */
export function zonedDay(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone }).format(date);
}

/** Wanduhrzeit eines Zeitpunkts in Minuten ab 0 Uhr in der Zeitzone */
export function zonedMinute(date: Date, timeZone: string): number {
  const local = new Date(date.getTime() + timeZoneOffset(date, timeZone));
  return local.getUTCHours() * 60 + local.getUTCMinutes();
}

/** Kalendertag um n Tage verschoben (reine Datumsrechnung, ohne Zeitzone) */
export function shiftDay(day: string, days: number): string {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}
