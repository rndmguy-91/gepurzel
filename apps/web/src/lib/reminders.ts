import type { ReminderDto } from '@gepurzel/shared';
import { formatTime, fromIsoDate, relativeDayLabel } from './dates';

/**
 * Kurzer Hinweis zur Erinnerung, z. B. „In 30 Min. · 14:00“, „Morgen“, „seit gestern“.
 * Mit Bezug zählt dessen Zeitpunkt (der Termin beginnt …), sonst der Erinnerungszeitpunkt.
 */
export function reminderHint(r: ReminderDto, now: Date): string {
  const anchorStart = r.anchor.start ? new Date(r.anchor.start) : null;
  if (anchorStart && r.anchor.type !== 'none') {
    const minutes = Math.round((anchorStart.getTime() - now.getTime()) / 60_000);
    if (!r.anchor.allDay && minutes > 0 && minutes <= 120) {
      return `In ${minutes} Min. · ${formatTime.format(anchorStart)}`;
    }
    if (!r.anchor.allDay && minutes <= 0 && r.anchor.end && new Date(r.anchor.end) > now) {
      return `Läuft seit ${formatTime.format(anchorStart)}`;
    }
    const day = relativeDayLabel(anchorStart, now);
    return r.anchor.allDay ? day : `${day} · ${formatTime.format(anchorStart)}`;
  }
  const fire = fromIsoDate(r.fireDate);
  const day = relativeDayLabel(fire, now);
  if (r.fireDate < relativeIso(now))
    return `seit ${day.toLowerCase() === 'gestern' ? 'gestern' : day}`;
  return r.fireMinute !== null ? `${day} · ${formatTime.format(new Date(r.fireAt))}` : day;
}

function relativeIso(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
