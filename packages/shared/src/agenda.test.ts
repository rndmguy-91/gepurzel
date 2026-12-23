import { describe, expect, it } from 'vitest';
import {
  addIsoDays,
  homeAgenda,
  localDateTime,
  localIsoDate,
  minuteToTime,
  slotTiming,
  timeToMinute,
  toAgendaEntries,
} from './agenda';
import type { CalendarEventDto } from './calendar';
import {
  normalizeSchedule,
  normalizeSlots,
  todoInputSchema,
  type TaskSchedule,
  type TodoDto,
} from './todos';

const CHRISTOPH = '11111111-1111-4111-8111-111111111111';
const JANNIK = '22222222-2222-4222-8222-222222222222';

let counter = 0;
/** Testaufgabe; plannedDate/startMinute/durationMinutes ergeben ihren (einen) Termin */
function task(overrides: Partial<TodoDto> & Partial<TaskSchedule> = {}): TodoDto {
  counter += 1;
  const { plannedDate = null, startMinute = null, durationMinutes = null, ...rest } = overrides;
  return {
    id: `task-${counter}`,
    title: `Aufgabe ${counter}`,
    notes: null,
    slots: plannedDate ? [{ plannedDate, startMinute, durationMinutes }] : [],
    dueDate: null,
    assigneeIds: [],
    kind: 'TASK',
    color: null,
    source: 'MANUAL',
    eventId: null,
    projectId: null,
    done: false,
    doneAt: null,
    doneById: null,
    createdById: null,
    createdAt: '2026-12-01T08:00:00.000Z',
    ...rest,
  };
}

function event(title: string, start: string, end: string, people = [CHRISTOPH]): CalendarEventDto {
  return {
    id: `event-${title}`,
    title,
    notes: null,
    location: null,
    groupId: null,
    startsAt: new Date(start).toISOString(),
    endsAt: new Date(end).toISOString(),
    allDay: false,
    participantIds: people,
    source: 'local',
    color: null,
  };
}

/** Ort aller Aufgaben-IDs in der Startseite: jede ID darf nur einmal vorkommen */
function placements(agenda: ReturnType<typeof homeAgenda>): string[] {
  return [
    ...agenda.timeline.flatMap((i) => (i.task ? [i.task.id] : [])),
    ...agenda.today.map((i) => i.task.id),
  ];
}

describe('Datum und Uhrzeit', () => {
  it('rechnet Planungstage lokal, auch über die Sommerzeit-Umstellung', () => {
    // 29.03.2026: Um 2 Uhr springt die Uhr auf 3 Uhr
    const start = localDateTime('2026-03-29', 9 * 60);
    expect(start.getHours()).toBe(9);
    expect(localIsoDate(start)).toBe('2026-03-29');
    expect(addIsoDays('2026-03-28', 1)).toBe('2026-03-29');
    expect(addIsoDays('2026-10-24', 1)).toBe('2026-10-25');
    expect(addIsoDays('2026-12-31', 1)).toBe('2027-01-01');
  });

  it('wandelt Uhrzeiten hin und zurück', () => {
    expect(timeToMinute('14:30')).toBe(870);
    expect(minuteToTime(870)).toBe('14:30');
    expect(timeToMinute('24:00')).toBeNull();
  });
});

describe('Planung einer Aufgabe', () => {
  it('braucht für eine einfache Aufgabe nur den Titel', () => {
    expect(todoInputSchema.parse({ title: 'Steuererklärung' })).toMatchObject({
      title: 'Steuererklärung',
      assigneeIds: [],
      kind: 'TASK',
    });
  });

  it('lehnt eine Uhrzeit ohne Datum ab', () => {
    expect(todoInputSchema.safeParse({ title: 'x', slots: [{ startMinute: 600 }] }).success).toBe(
      false,
    );
    expect(
      normalizeSchedule({ plannedDate: null, startMinute: 600, durationMinutes: null }).ok,
    ).toBe(false);
  });

  it('entfernt mit dem Datum auch Uhrzeit und Dauer', () => {
    expect(
      normalizeSchedule(
        { plannedDate: null, startMinute: 600, durationMinutes: 60 },
        { plannedDate: true },
      ),
    ).toEqual({ ok: true, value: { plannedDate: null, startMinute: null, durationMinutes: null } });
  });

  it('entfernt mit der Uhrzeit die Dauer, und der Block endet spätestens um Mitternacht', () => {
    expect(
      normalizeSchedule({ plannedDate: '2026-12-24', startMinute: null, durationMinutes: 60 }),
    ).toEqual({
      ok: true,
      value: { plannedDate: '2026-12-24', startMinute: null, durationMinutes: null },
    });
    expect(
      normalizeSchedule({ plannedDate: '2026-12-24', startMinute: 23 * 60, durationMinutes: 120 })
        .ok,
    ).toBe(false);
  });

  it('erscheint nur mit Uhrzeit im Kalender, mit Dauer als belegter Zeitblock', () => {
    const unplanned = task();
    const day = task({ plannedDate: '2026-12-22' });
    const timed = task({ plannedDate: '2026-12-22', startMinute: 14 * 60 });
    const block = task({
      plannedDate: '2026-12-22',
      startMinute: 14 * 60,
      durationMinutes: 120,
      assigneeIds: [CHRISTOPH, JANNIK],
    });
    expect(slotTiming(unplanned.slots[0]).state).toBe('unplanned');
    expect(slotTiming(day.slots[0]).state).toBe('day');
    const entries = toAgendaEntries([], [unplanned, day, timed, block]);
    expect(entries.map((e) => e.id)).toEqual([timed.id, block.id].sort());
    const blockEntry = entries.find((e) => e.id === block.id)!;
    expect(blockEntry).toMatchObject({
      type: 'task',
      occupies: true,
      personIds: [CHRISTOPH, JANNIK],
    });
    expect(blockEntry.end.getHours()).toBe(16);
    expect(entries.find((e) => e.id === timed.id)?.occupies).toBe(false);
  });
});

describe('Startseite', () => {
  const now = new Date(2026, 11, 22, 17, 0); // 22.12.2026, 17:00
  const today = '2026-12-22';

  it('ordnet Termine und Aufgaben chronologisch in den Tagesablauf', () => {
    const lodge = task({
      title: 'Lodge aufräumen',
      plannedDate: today,
      startMinute: 18 * 60,
      durationMinutes: 60,
      assigneeIds: [CHRISTOPH, JANNIK],
    });
    const agenda = homeAgenda({
      tasks: [lodge],
      events: [
        event('Zahnarzt', '2026-12-22T09:00', '2026-12-22T10:00'),
        event('Abendessen', '2026-12-22T19:00', '2026-12-22T21:00'),
        event('Läuft', '2026-12-22T16:30', '2026-12-22T17:30'),
      ],
      now,
    });
    // Vergangener Termin verschwindet, laufender bleibt
    expect(agenda.timeline.map((i) => i.entry.title)).toEqual([
      'Läuft',
      'Lodge aufräumen',
      'Abendessen',
    ]);
    expect(agenda.timeline[0]?.running).toBe(true);
    expect(agenda.timeline[1]?.entry.type).toBe('task');
  });

  it('lässt ganztägige Termine aus dem Tagesablauf', () => {
    const biotonne = {
      ...event('Abholung Biotonne', '2026-12-22T00:00', '2026-12-23T00:00'),
      allDay: true,
    };
    const agenda = homeAgenda({
      tasks: [],
      events: [biotonne, event('Abendessen', '2026-12-22T19:00', '2026-12-22T21:00')],
      now,
    });
    expect(agenda.timeline.map((i) => i.entry.title)).toEqual(['Abendessen']);
  });

  it('zeigt jede Aufgabe nur einmal (Tagesablauf vor „Heute noch“)', () => {
    const timedAndDue = task({
      plannedDate: today,
      startMinute: 14 * 60,
      durationMinutes: 120,
      dueDate: today,
    });
    const reminder = task({ kind: 'REMINDER', plannedDate: today, dueDate: today });
    const dayAndDue = task({ plannedDate: today, dueDate: today });
    const agenda = homeAgenda({ tasks: [timedAndDue, reminder, dayAndDue], events: [], now });
    const ids = placements(agenda);
    expect(new Set(ids).size).toBe(ids.length);
    expect(agenda.today.map((i) => i.task.id)).toEqual([dayAndDue.id]);
    expect(agenda.today[0]?.reason).toBe('due-today');
  });

  it('zeigt Aufgaben mit aktiver Erinnerung nur in der Erinnerungsleiste', () => {
    const reminded = task({ plannedDate: today });
    const other = task({ plannedDate: today });
    const agenda = homeAgenda({
      tasks: [reminded, other],
      events: [],
      now,
      remindedTaskIds: new Set([reminded.id]),
    });
    expect(placements(agenda)).toEqual([other.id]);
  });

  it('lässt verpasste Aufgaben sichtbar und unterscheidet verpasst von überfällig', () => {
    // Heute 14–16 Uhr geplant, um 17 Uhr noch offen: bleibt im Tagesablauf, als verpasst
    const missedToday = task({ plannedDate: today, startMinute: 14 * 60, durationMinutes: 120 });
    // Gestern geplant, erst in drei Wochen fällig: verpasst, nicht überfällig
    const missed = task({ plannedDate: '2026-12-21', dueDate: '2027-01-12' });
    // Fälligkeit überschritten
    const overdue = task({ dueDate: '2026-12-20' });
    const agenda = homeAgenda({ tasks: [missedToday, missed, overdue], events: [], now });
    expect(agenda.timeline[0]).toMatchObject({ missed: true, running: false });
    expect(agenda.today.map((i) => [i.task.id, i.reason])).toEqual([
      [overdue.id, 'overdue'],
      [missed.id, 'missed'],
    ]);
    // nicht automatisch erledigt oder verschoben
    expect(missedToday.done).toBe(false);
    expect(missedToday.slots[0]?.plannedDate).toBe(today);
  });

  it('zeigt ungeplante Aufgaben nur kompakt unter „weitere“', () => {
    const agenda = homeAgenda({
      tasks: [task(), task(), task({ plannedDate: '2026-12-30' }), task({ done: true })],
      events: [],
      now,
    });
    expect(agenda.today).toEqual([]);
    expect(agenda.moreOpen).toBe(3);
    // kompakt: nur die ungeplanten, nicht die für später eingeplante
    expect(agenda.more).toHaveLength(2);
    expect(agenda.more.every((t) => t.slots.length === 0)).toBe(true);
  });

  it('zeigt heute erledigte Aufgaben weiter abgehakt an', () => {
    const done = task({
      plannedDate: today,
      done: true,
      doneAt: new Date(2026, 11, 22, 10, 0).toISOString(),
    });
    const agenda = homeAgenda({ tasks: [done], events: [], now });
    expect(agenda.today).toEqual([{ task: done, reason: 'done' }]);
  });

  it('ordnet nach einem Tageswechsel neu ein', () => {
    const planned = task({ plannedDate: today, startMinute: 20 * 60 });
    const before = homeAgenda({
      tasks: [planned],
      events: [],
      now: new Date(2026, 11, 22, 23, 59),
    });
    const after = homeAgenda({ tasks: [planned], events: [], now: new Date(2026, 11, 23, 0, 1) });
    expect(before.timeline.map((i) => i.task?.id)).toEqual([planned.id]);
    expect(after.timeline).toEqual([]);
    expect(after.today).toEqual([{ task: planned, reason: 'missed' }]);
  });
});

describe('mehrere Termine je Aufgabe', () => {
  const today = '2026-12-22';
  const now = localDateTime(today, 12 * 60);

  it('bereinigt, sortiert und entfernt doppelte Termine', () => {
    const result = normalizeSlots([
      { plannedDate: '2026-12-24', startMinute: 600, durationMinutes: 60 },
      { plannedDate: '2026-12-23', startMinute: null, durationMinutes: 30 },
      { plannedDate: '2026-12-24', startMinute: 600, durationMinutes: 60 },
    ]);
    expect(result).toEqual({
      ok: true,
      value: [
        { plannedDate: '2026-12-23', startMinute: null, durationMinutes: null },
        { plannedDate: '2026-12-24', startMinute: 600, durationMinutes: 60 },
      ],
    });
  });

  it('erscheint zu jedem Termin mit Uhrzeit im Kalender, eine Aufgabe bleibt ein Datensatz', () => {
    const lodge: TodoDto = {
      ...task({ title: 'Lodge' }),
      slots: [
        { plannedDate: '2026-12-26', startMinute: 14 * 60, durationMinutes: 120 },
        { plannedDate: '2026-12-27', startMinute: 10 * 60, durationMinutes: 60 },
        { plannedDate: '2026-12-28', startMinute: null, durationMinutes: null },
      ],
    };
    const entries = toAgendaEntries([], [lodge]);
    expect(entries.map((e) => [e.key, e.slot])).toEqual([
      [`task:${lodge.id}:0`, 0],
      [`task:${lodge.id}:1`, 1],
    ]);
  });

  it('zeigt auf der Startseite nur einen Eintrag je Aufgabe, und verpasst ist erst der letzte Termin', () => {
    const twiceToday: TodoDto = {
      ...task({ title: 'Zweimal' }),
      slots: [
        { plannedDate: today, startMinute: 9 * 60, durationMinutes: 60 },
        { plannedDate: today, startMinute: 15 * 60, durationMinutes: 60 },
      ],
    };
    const laterAgain: TodoDto = {
      ...task({ title: 'Später wieder' }),
      slots: [
        { plannedDate: '2026-12-20', startMinute: null, durationMinutes: null },
        { plannedDate: '2026-12-30', startMinute: null, durationMinutes: null },
      ],
    };
    const agenda = homeAgenda({ tasks: [twiceToday, laterAgain], events: [], now });
    // heute: der nächste noch kommende Termin, nicht beide
    expect(agenda.timeline.map((i) => i.entry.key)).toEqual([`task:${twiceToday.id}:1`]);
    // ein späterer Termin steht noch aus: nicht verpasst, nicht unter „Heute“
    expect(agenda.today.map((i) => i.task.id)).not.toContain(laterAgain.id);
  });
});
