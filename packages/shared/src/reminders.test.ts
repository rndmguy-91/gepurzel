import { describe, expect, it } from 'vitest';
import {
  activeReminders,
  reminderFire,
  reminderPreset,
  reminderRuleLabel,
  type ReminderDto,
} from './reminders';
import { suggestColor } from './import';

const TZ = 'Europe/Berlin';
const fire = (
  r: Parameters<typeof reminderFire>[0],
  anchor: Parameters<typeof reminderFire>[1],
) => {
  const result = reminderFire(r, anchor, TZ);
  return result && { ...result, fireAt: result.fireAt.toISOString() };
};

describe('reminderFire', () => {
  it('rechnet Minuten vor einem Termin mit Uhrzeit', () => {
    expect(
      fire({ kind: 'RELATIVE', offsetMinutes: 30 }, { day: '2027-02-15', startMinute: 9 * 60 }),
    ).toEqual({
      fireDate: '2027-02-15',
      fireMinute: 8 * 60 + 30,
      fireAt: '2027-02-15T07:30:00.000Z',
    });
  });

  it('geht über Mitternacht in den Vortag', () => {
    expect(
      fire({ kind: 'RELATIVE', offsetMinutes: 60 }, { day: '2027-02-15', startMinute: 30 }),
    ).toMatchObject({ fireDate: '2027-02-14', fireMinute: 23 * 60 + 30 });
  });

  it('rechnet über die Sommerzeit-Umstellung echte Zeitspannen', () => {
    // 28. März 2027, 3 Uhr Sommerzeit; zwei Stunden vorher ist 0 Uhr Winterzeit
    expect(
      fire({ kind: 'RELATIVE', offsetMinutes: 120 }, { day: '2027-03-28', startMinute: 3 * 60 }),
    ).toEqual({ fireDate: '2027-03-28', fireMinute: 0, fireAt: '2027-03-27T23:00:00.000Z' });
  });

  it('gilt bei Tagen ohne Uhrzeit für den ganzen Tag, sonst zur gewählten Uhrzeit', () => {
    const geburtstag = { day: '2027-02-15', startMinute: null };
    expect(fire({ kind: 'RELATIVE', offsetDays: 7 }, geburtstag)).toEqual({
      fireDate: '2027-02-08',
      fireMinute: null,
      fireAt: '2027-02-07T23:00:00.000Z',
    });
    expect(fire({ kind: 'RELATIVE', offsetDays: 1, atMinute: 18 * 60 }, geburtstag)).toMatchObject({
      fireDate: '2027-02-14',
      fireMinute: 18 * 60,
    });
    expect(fire({ kind: 'RELATIVE', offsetDays: 0 }, geburtstag)?.fireDate).toBe('2027-02-15');
  });

  it('macht aus Minuten vor einem ganztägigen Termin ganze Tage', () => {
    expect(
      fire({ kind: 'RELATIVE', offsetMinutes: 30 }, { day: '2027-02-15', startMinute: null }),
    ).toMatchObject({ fireDate: '2027-02-14', fireMinute: null });
  });

  it('wandert mit, wenn der Termin verschoben wird; feste Erinnerungen nicht', () => {
    const relative = { kind: 'RELATIVE' as const, offsetDays: 1 };
    const absolute = { kind: 'ABSOLUTE' as const, date: '2027-02-10', atMinute: 9 * 60 };
    const before = { day: '2027-02-15', startMinute: null };
    const after = { day: '2027-02-20', startMinute: null };
    expect(fire(relative, before)?.fireDate).toBe('2027-02-14');
    expect(fire(relative, after)?.fireDate).toBe('2027-02-19');
    expect(fire(absolute, before)).toEqual(fire(absolute, after));
  });

  it('hat ohne Bezug nur als feste Erinnerung einen Zeitpunkt', () => {
    expect(fire({ kind: 'RELATIVE', offsetDays: 1 }, null)).toBeNull();
    expect(fire({ kind: 'ABSOLUTE', date: '2027-01-05' }, null)?.fireDate).toBe('2027-01-05');
  });
});

describe('Beschriftung und Voreinstellungen', () => {
  it('erkennt Voreinstellungen und beschreibt eigene Regeln', () => {
    expect(reminderPreset({ kind: 'RELATIVE', offsetMinutes: 15 })?.label).toBe('15 Min. vorher');
    expect(reminderRuleLabel({ kind: 'RELATIVE', offsetDays: 1, atMinute: 18 * 60 })).toBe(
      '1 Tag vorher, 18:00',
    );
    expect(reminderRuleLabel({ kind: 'ABSOLUTE', date: '2026-12-24' })).toBe('Am 24.12.2026');
  });

  it('schlägt Farben für Müllkategorien vor, ohne Stadt-Sonderfall', () => {
    expect(suggestColor('Restmüll')).toBe('black');
    expect(suggestColor('Abholung Biotonne')).toBe('brown');
    expect(suggestColor('Altpapier')).toBe('blue');
    expect(suggestColor('Gelber Sack')).toBe('yellow');
    expect(suggestColor('Geburtstag Oma')).toBeNull();
  });
});

function reminder(rest: Partial<ReminderDto> & { fireAt: string }): ReminderDto {
  return {
    id: Math.random().toString(36).slice(2),
    kind: 'ABSOLUTE',
    offsetMinutes: null,
    offsetDays: null,
    date: rest.fireAt.slice(0, 10),
    atMinute: null,
    text: 'Erinnerung',
    color: null,
    eventId: null,
    todoId: null,
    slotId: null,
    fireDate: rest.fireAt.slice(0, 10),
    fireMinute: null,
    acknowledgedAt: null,
    acknowledgedById: null,
    personIds: [],
    source: 'MANUAL',
    anchor: {
      type: 'none',
      id: null,
      title: '',
      color: null,
      start: null,
      end: null,
      allDay: true,
      done: false,
    },
    ...rest,
  };
}

describe('activeReminders', () => {
  const now = new Date('2026-12-22T10:00:00Z');
  const anchor = (type: 'event' | 'task', end: string | null, done = false) => ({
    type,
    id: type,
    title: type,
    color: null,
    start: null,
    end,
    allDay: false,
    done,
  });

  it('zeigt fällige Erinnerungen genau einmal; Antippen oder Bestätigen blendet nichts aus', () => {
    const due = reminder({ fireAt: '2026-12-22T09:00:00Z' });
    const later = reminder({ fireAt: '2026-12-22T11:00:00Z' });
    const seen = reminder({
      fireAt: '2026-12-22T08:00:00Z',
      acknowledgedAt: '2026-12-22T08:05:00Z',
    });
    expect(activeReminders([due, due, later, seen], now).map((r) => r.id)).toEqual([
      seen.id,
      due.id,
    ]);
  });

  it('blendet aus, wenn der Anlass vorbei ist, offene Aufgaben aber erst nach dem Erledigen', () => {
    const yesterday = reminder({ fireAt: '2026-12-21T08:00:00Z' });
    const eventOver = reminder({
      fireAt: '2026-12-22T07:30:00Z',
      anchor: anchor('event', '2026-12-22T09:00:00Z'),
    });
    const eventToday = reminder({
      fireAt: '2026-12-22T07:30:00Z',
      anchor: anchor('event', '2026-12-22T23:00:00Z'),
    });
    const openTask = reminder({
      fireAt: '2026-12-20T07:00:00Z',
      anchor: anchor('task', '2026-12-20T23:00:00Z'),
    });
    const doneToday = reminder({
      fireAt: '2026-12-22T07:00:00Z',
      anchor: anchor('task', '2026-12-22T23:00:00Z', true),
    });
    const doneEarlier = reminder({
      fireAt: '2026-12-20T07:00:00Z',
      anchor: anchor('task', '2026-12-20T23:00:00Z', true),
    });
    expect(
      activeReminders(
        [yesterday, eventOver, eventToday, openTask, doneToday, doneEarlier],
        now,
      ).map((r) => r.id),
    ).toEqual([openTask.id, doneToday.id, eventToday.id]);
  });
});
