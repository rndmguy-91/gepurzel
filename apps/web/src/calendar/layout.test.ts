import { describe, expect, it } from 'vitest';
import { layoutDay, type CalendarEvent } from './layout';

const day = new Date(2026, 11, 20);
const at = (hour: number, minute = 0, date = 20) => new Date(2026, 11, date, hour, minute);
const event = (overrides: Partial<CalendarEvent>): CalendarEvent => ({
  type: 'event',
  id: 'e',
  key: 'event:e',
  title: 'Termin',
  start: at(9),
  end: at(10),
  allDay: false,
  personIds: ['a'],
  done: false,
  occupies: true,
  slot: 0,
  ...overrides,
});

describe('layoutDay', () => {
  it('legt einen Einzeltermin in die Spalte der Person', () => {
    const [result] = layoutDay([event({ personIds: ['b'] })], ['a', 'b'], day);
    expect(result).toMatchObject({
      startMinute: 540,
      endMinute: 600,
      firstColumn: 1,
      lastColumn: 1,
      shared: false,
    });
  });

  it('lässt einen gemeinsamen Termin über beide Spalten laufen', () => {
    const [result] = layoutDay([event({ personIds: ['b', 'a'] })], ['a', 'b'], day);
    expect(result).toMatchObject({ firstColumn: 0, lastColumn: 1, shared: true });
  });

  it('schneidet Termine über Mitternacht auf den Tag zu', () => {
    const [result] = layoutDay([event({ start: at(22, 0, 19), end: at(1, 30) })], ['a'], day);
    expect(result).toMatchObject({ startMinute: 0, endMinute: 90 });
  });

  it('gibt sehr kurzen Terminen eine Mindesthöhe', () => {
    const [result] = layoutDay([event({ start: at(12), end: at(12, 5) })], ['a'], day);
    expect(result?.endMinute).toBe(12 * 60 + 20);
  });

  it('legt eine Aufgabe für alle über alle Spalten', () => {
    const [result] = layoutDay([event({ type: 'task', personIds: [] })], ['a', 'b'], day);
    expect(result).toMatchObject({ firstColumn: 0, lastColumn: 1 });
  });

  it('lässt Termine anderer Tage und fremder Personen weg und sortiert nach Beginn', () => {
    const results = layoutDay(
      [
        event({ id: 'spaet', start: at(18), end: at(19) }),
        event({ id: 'morgen', start: at(9, 0, 21), end: at(10, 0, 21) }),
        event({ id: 'fremd', personIds: ['x'] }),
        event({ id: 'frueh', start: at(7), end: at(8) }),
      ],
      ['a'],
      day,
    );
    expect(results.map((r) => r.event.id)).toEqual(['frueh', 'spaet']);
  });
});
