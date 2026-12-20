import { describe, expect, it } from 'vitest';
import { monthGrid, relativeDayLabel, startOfWeek, toIsoDate } from './dates';

describe('Datumshilfen', () => {
  it('beginnt die Woche am Montag', () => {
    expect(toIsoDate(startOfWeek(new Date(2026, 11, 20)))).toBe('2026-12-14');
    expect(toIsoDate(startOfWeek(new Date(2026, 11, 21)))).toBe('2026-12-21');
  });

  it('baut ein Monatsraster aus vollen Wochen', () => {
    const days = monthGrid(new Date(2026, 11, 1));
    expect(days.length % 7).toBe(0);
    expect(toIsoDate(days[0]!)).toBe('2026-11-30');
    expect(toIsoDate(days.at(-1)!)).toBe('2027-01-03');
  });

  it('beschriftet nahe Tage relativ', () => {
    const today = new Date(2026, 11, 20, 15);
    expect(relativeDayLabel(new Date(2026, 11, 21), today)).toBe('Morgen');
    expect(relativeDayLabel(new Date(2026, 11, 20, 8), today)).toBe('Heute');
  });
});
