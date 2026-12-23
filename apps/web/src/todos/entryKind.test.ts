import { describe, expect, it } from 'vitest';
import { entryKind } from './entryKind';
import { newSlot, slotLabel, slotOrder, type SlotDraft } from './slotTime';

const kind = (isTask: boolean, slotCount: number, reminderCount: number) =>
  entryKind({ isTask, slotCount, reminderCount });
const slot = (plannedDate: string, startMinute: number | null, durationMinutes: number | null) =>
  ({ plannedDate, startMinute, durationMinutes }) satisfies SlotDraft;

describe('entryKind', () => {
  it('benennt jede Kombination', () => {
    expect(kind(true, 0, 0)).toBe('Aufgabe');
    expect(kind(true, 0, 1)).toBe('Aufgabe');
    expect(kind(true, 1, 0)).toBe('Aufgabe mit Termin');
    expect(kind(true, 3, 1)).toBe('Aufgabe mit 3 Terminen');
    expect(kind(false, 1, 0)).toBe('Termin');
    expect(kind(false, 2, 1)).toBe('2 Termine');
    expect(kind(false, 0, 1)).toBe('Erinnerung');
    expect(kind(false, 0, 0)).toBeNull();
  });
});

describe('Termine in der Übersicht', () => {
  const slots = [
    slot('2026-12-28', null, null),
    slot('2026-12-23', 15 * 60, 60),
    slot('2026-12-24', 14 * 60, 120),
  ];
  it('sortiert zeitlich, ohne die Positionen zu ändern', () => {
    expect(slotOrder(slots)).toEqual([1, 2, 0]);
  });
  it('nennt Tag und Zeit', () => {
    expect(slotLabel(slots[1]!, '2026-12-23')).toBe('Heute, 15:00–16:00');
    expect(slotLabel(slots[2]!, '2026-12-23')).toBe('Morgen, 14:00–16:00');
    expect(slotLabel(slots[0]!, '2026-12-23')).toBe('Montag, ganztägig');
    expect(slotLabel({ ...slots[0]!, endDate: '2026-12-30' }, '2026-12-23')).toBe(
      'Montag – Mi., 30. Dez., ganztägig',
    );
  });
  it('schlägt den nächsten Termin ohne Ort und Erinnerung des letzten vor', () => {
    const last = { ...slots[2]!, id: 'x', location: 'Bonn', reminders: [] };
    expect(newSlot([last])).toEqual(slot('2026-12-25', 14 * 60, 120));
  });
});
