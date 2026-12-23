import { describe, expect, it } from 'vitest';
import type { CalendarEventDto } from '@gepurzel/shared';
import {
  endDateOf,
  endOf,
  eventSlot,
  slotRange,
  withEnd,
  withEndDate,
  withStartDate,
  type SlotDraft,
} from './slotTime';

const evening: SlotDraft = {
  plannedDate: '2026-12-23',
  startMinute: 20 * 60,
  durationMinutes: 60,
};
const event = (start: Date, end: Date, allDay = false) =>
  ({ startsAt: start.toISOString(), endsAt: end.toISOString(), allDay }) as CalendarEventDto;

describe('Termine über mehrere Tage', () => {
  it('bleibt am selben Tag bei der Dauer', () => {
    expect(withEnd(evening, 22 * 60)).toEqual({ ...evening, durationMinutes: 120 });
    // Ende um Mitternacht gehört noch zum Tag, angezeigt wird 00:00 am nächsten
    const midnight = withEnd(evening, 24 * 60);
    expect(midnight).toEqual({ ...evening, durationMinutes: 240 });
    expect(endDateOf(midnight)).toBe('2026-12-24');
  });

  it('setzt ein späteres Enddatum und nimmt es wieder zurück', () => {
    const long = withEndDate(evening, '2026-12-25');
    expect(long).toMatchObject({ endDate: '2026-12-25', endMinute: 21 * 60 });
    expect(endOf(long)).toBe(2 * 1440 + 21 * 60);
    expect(withEndDate(long, '2026-12-23')).toEqual(evening);
    // vor dem Beginn gibt es nicht
    expect(withEndDate(long, '2026-12-01')).toEqual(evening);
  });

  it('verschiebt das Ende mit dem ersten Tag', () => {
    const moved = withStartDate(withEndDate(evening, '2026-12-25'), '2026-12-30');
    expect(moved.endDate).toBe('2027-01-01');
  });

  it('liest bestehende Termine und gibt dieselben Zeitpunkte zurück', () => {
    const cases = [
      event(new Date(2026, 11, 23, 20), new Date(2026, 11, 24, 11, 30)),
      event(new Date(2026, 11, 23, 20), new Date(2026, 11, 24, 0)),
      event(new Date(2026, 11, 23), new Date(2026, 11, 24), true),
      event(new Date(2026, 11, 23), new Date(2026, 11, 27), true),
      // über die Umstellung auf Sommerzeit
      event(new Date(2027, 2, 27, 22), new Date(2027, 2, 28, 9)),
    ];
    for (const e of cases) {
      const { start, end } = slotRange(eventSlot(e), 60);
      expect([start.toISOString(), end.toISOString()]).toEqual([e.startsAt, e.endsAt]);
    }
    expect(eventSlot(cases[3]!).endDate).toBe('2026-12-26');
  });
});
