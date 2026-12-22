import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseIcs } from './ics';

const content = readFileSync(join(__dirname, '../../test/fixtures/abfall.ics'), 'utf8');
const parse = () =>
  parseIcs(content, { timeZone: 'Europe/Berlin', from: '2026-01-01', to: '2028-12-31' });

describe('parseIcs', () => {
  it('liest Kalendername, Einträge und meldet Nicht-Unterstütztes', () => {
    const result = parse();
    expect(result.calendarName).toBe('Abfallkalender Musterstadt');
    expect(result.problems.map((p) => p.message)).toEqual([
      'Nur Kalendereinträge (VEVENT) werden unterstützt',
    ]);
    // abgesagte Termine fallen weg
    expect(result.entries.some((e) => e.title === 'Gelber Sack')).toBe(false);
  });

  it('löst Wiederholungen auf: EXDATE fällt weg, geänderte Vorkommen gelten', () => {
    const bio = parse().entries.filter((e) => e.title === 'Abholung Biotonne');
    // 5.1., 19.1. (ausgenommen), 2.2. → verschoben auf 3.2., 16.2.
    expect(bio.map((e) => e.date)).toEqual(['2027-01-05', '2027-02-03', '2027-02-16']);
    expect(bio.every((e) => e.allDay && e.startMinute === null)).toBe(true);
    // stabile Identität je Vorkommen, auch für das verschobene
    expect(bio.map((e) => e.key)).toEqual([
      'bio-2027@beispiel#2027-01-05',
      'bio-2027@beispiel#2027-02-02',
      'bio-2027@beispiel#2027-02-16',
    ]);
  });

  it('behandelt Uhrzeiten zonenrichtig, auch nach der Sommerzeit-Umstellung', () => {
    const papier = parse().entries.find((e) => e.title === 'Altpapier')!;
    expect(papier).toMatchObject({ date: '2027-03-29', startMinute: 7 * 60 + 30, allDay: false });
    expect(papier.start.toISOString()).toBe('2027-03-29T05:30:00.000Z');
    expect(papier.category).toBe('Papier');
  });

  it('ganztägige Einträge ohne Ende dauern einen Tag', () => {
    const rest = parse().entries.find((e) => e.title === 'Restmüll')!;
    expect(rest.date).toBe('2027-01-08');
    expect(rest.end.getTime() - rest.start.getTime()).toBe(24 * 3600 * 1000);
  });

  it('beschränkt auf den Zeitraum', () => {
    const result = parseIcs(content, {
      timeZone: 'Europe/Berlin',
      from: '2027-02-01',
      to: '2027-02-28',
    });
    expect(result.entries.map((e) => e.date)).toEqual(['2027-02-03', '2027-02-16']);
  });

  it('lehnt Dateien ab, die keine ICS-Datei sind', () => {
    expect(() =>
      parseIcs('hallo', { timeZone: 'Europe/Berlin', from: '2026-01-01', to: '2027-01-01' }),
    ).toThrow();
  });
});
