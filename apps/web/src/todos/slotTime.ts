import {
  addIsoDays,
  localDateTime,
  localIsoDate,
  MINUTES_PER_DAY,
  minuteToTime,
  type CalendarEventDto,
  type ReminderInput,
  type TaskSlot,
} from '@gepurzel/shared';
import { dayLabel, suggestedStart } from './schedule';

/**
 * Termin im Dialog (mit Kennung, sobald er gespeichert ist). Endet er an einem späteren Tag,
 * stehen `endDate` und (mit Uhrzeit) `endMinute`, sonst wie bei Aufgaben die Dauer.
 * Nur reine Termine können über mehrere Tage gehen. Erinnerungen gehören zum einzelnen Termin.
 */
export type SlotDraft = TaskSlot & {
  endDate?: string;
  endMinute?: number;
  reminders?: ReminderInput[];
};

/** Ganze Tage von `from` bis `to` (YYYY-MM-DD), unabhängig von der Sommerzeit */
export function daysBetween(from: string, to: string): number {
  const utc = (day: string) => Date.parse(`${day}T00:00:00Z`);
  return Math.round((utc(to) - utc(from)) / 86_400_000);
}

/** Ende in Minuten ab 0 Uhr des ersten Tags (über 1440 = späterer Tag); null = kein Ende */
export function endOf(slot: SlotDraft): number | null {
  if (slot.startMinute === null) return null;
  if (slot.endDate) {
    return daysBetween(slot.plannedDate, slot.endDate) * MINUTES_PER_DAY + (slot.endMinute ?? 0);
  }
  return slot.durationMinutes === null ? null : slot.startMinute + slot.durationMinutes;
}

function withoutEnd(slot: SlotDraft): SlotDraft {
  const base = { ...slot };
  delete base.endDate;
  delete base.endMinute;
  return base;
}

/** Slot mit neuem Ende (Minuten ab 0 Uhr des ersten Tags); vor dem Beginn = kein Ende */
export function withEnd(slot: SlotDraft, end: number | null): SlotDraft {
  const base = withoutEnd(slot);
  const start = slot.startMinute;
  if (start === null || end === null || end <= start) return { ...base, durationMinutes: null };
  if (end <= MINUTES_PER_DAY) return { ...base, durationMinutes: end - start };
  return {
    ...base,
    durationMinutes: null,
    endDate: addIsoDays(slot.plannedDate, Math.floor(end / MINUTES_PER_DAY)),
    endMinute: end % MINUTES_PER_DAY,
  };
}

/** Anderer erster Tag: das Ende wandert mit, die Länge bleibt */
export function withStartDate(slot: SlotDraft, day: string): SlotDraft {
  return {
    ...slot,
    plannedDate: day,
    ...(slot.endDate
      ? { endDate: addIsoDays(day, daysBetween(slot.plannedDate, slot.endDate)) }
      : {}),
  };
}

/** Tag, an dem der Termin endet */
export function endDateOf(slot: SlotDraft): string {
  const end = endOf(slot);
  if (end === null) return slot.endDate ?? slot.plannedDate;
  return addIsoDays(slot.plannedDate, Math.floor(end / MINUTES_PER_DAY));
}

/** Anderer Tag für das Ende (nicht vor dem Beginn); die Uhrzeit bleibt */
export function withEndDate(slot: SlotDraft, day: string): SlotDraft {
  const days = Math.max(0, daysBetween(slot.plannedDate, day));
  if (slot.startMinute === null) {
    const base = withoutEnd(slot);
    return days > 0 ? { ...base, endDate: addIsoDays(slot.plannedDate, days) } : base;
  }
  const minute = (endOf(slot) ?? slot.startMinute) % MINUTES_PER_DAY;
  return withEnd(slot, days * MINUTES_PER_DAY + minute);
}

/** Bestehender Termin als Abschnitt im Dialog */
export function eventSlot(event: CalendarEventDto): SlotDraft {
  const start = new Date(event.startsAt);
  const end = new Date(event.endsAt);
  const plannedDate = localIsoDate(start);
  const slot: SlotDraft = {
    id: event.id,
    plannedDate,
    startMinute: null,
    durationMinutes: null,
    location: event.location,
  };
  if (event.allDay) {
    // Ende ist die Mitternacht nach dem letzten Tag
    const last = localIsoDate(new Date(end.getTime() - 1));
    return last > plannedDate ? { ...slot, endDate: last } : slot;
  }
  const minutes = (d: Date) => d.getHours() * 60 + d.getMinutes();
  return withEnd(
    { ...slot, startMinute: minutes(start) },
    daysBetween(plannedDate, localIsoDate(end)) * MINUTES_PER_DAY + minutes(end),
  );
}

/** Beginn und Ende als Zeitpunkte; ohne Ende dauert der Termin `fallback` Minuten */
export function slotRange(slot: SlotDraft, fallback: number): { start: Date; end: Date } {
  if (slot.startMinute === null) {
    return {
      start: localDateTime(slot.plannedDate),
      end: localDateTime(addIsoDays(slot.endDate ?? slot.plannedDate, 1)),
    };
  }
  const end = endOf(slot) ?? slot.startMinute + fallback;
  return {
    start: localDateTime(slot.plannedDate, slot.startMinute),
    end: localDateTime(
      addIsoDays(slot.plannedDate, Math.floor(end / MINUTES_PER_DAY)),
      end % MINUTES_PER_DAY,
    ),
  };
}

/** „12:00–13:00“ bzw. „12:00“ (ohne Ende) */
function clockRange(slot: SlotDraft): string {
  const start = minuteToTime(slot.startMinute ?? 0);
  const end = endOf(slot);
  return end === null ? start : `${start}–${minuteToTime(end % MINUTES_PER_DAY)}`;
}

const weekday = new Intl.DateTimeFormat('de-DE', { weekday: 'long' });

/**
 * Termin in der Übersicht: „Heute, 15:00–16:00“, „Montag, ganztägig“. Das Datum selbst zeigt
 * die Kalenderkachel daneben; nur ein späterer letzter Tag steht mit Datum da.
 */
export function slotLabel(slot: SlotDraft, today = localIsoDate(new Date())): string {
  const near = dayLabel(slot.plannedDate, today);
  const day = /^(Heute|Morgen|Gestern)$/.test(near)
    ? near
    : weekday.format(localDateTime(slot.plannedDate));
  if (slot.endDate) {
    const last = dayLabel(slot.endDate, today);
    return slot.startMinute === null
      ? `${day} – ${last}, ganztägig`
      : `${day}, ${minuteToTime(slot.startMinute)} – ${last}, ${minuteToTime(slot.endMinute ?? 0)}`;
  }
  return slot.startMinute === null ? `${day}, ganztägig` : `${day}, ${clockRange(slot)}`;
}

/** Positionen in zeitlicher Reihenfolge; ganztägige zuerst. Die Positionen selbst bleiben. */
export function slotOrder(slots: SlotDraft[]): number[] {
  const key = (s: SlotDraft) =>
    `${s.plannedDate} ${String((s.startMinute ?? -1) + 1).padStart(4, '0')}`;
  return slots.map((_, i) => i).sort((a, b) => key(slots[a]!).localeCompare(key(slots[b]!)));
}

/** Neuer Termin: heute zur nächsten vollen Stunde bzw. einen Tag nach dem spätesten */
export function newSlot(slots: SlotDraft[]): SlotDraft {
  const last = slots[slotOrder(slots).at(-1) ?? -1];
  if (last) {
    const next = withStartDate(last, addIsoDays(last.plannedDate, 1));
    delete next.id;
    // Ort und Erinnerung gehören nur zum jeweiligen Termin
    delete next.location;
    delete next.reminders;
    return next;
  }
  const today = localIsoDate(new Date());
  const start = suggestedStart(today);
  return withEnd(
    { plannedDate: today, startMinute: start, durationMinutes: null },
    Math.min(start + 60, MINUTES_PER_DAY),
  );
}

/** Gleiche Zeit (der Ort zählt nicht) */
export const sameSlot = (a: SlotDraft, b: SlotDraft) =>
  a.plannedDate === b.plannedDate &&
  a.startMinute === b.startMinute &&
  endDateOf(a) === endDateOf(b) &&
  endOf(a) === endOf(b);
