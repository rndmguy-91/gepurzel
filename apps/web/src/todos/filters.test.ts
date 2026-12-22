import { describe, expect, it } from 'vitest';
import type { ProjectDto, TaskSchedule, TodoDto } from '@gepurzel/shared';
import { groupTasks } from './filters';

const ME = '11111111-1111-4111-8111-111111111111';
const YOU = '22222222-2222-4222-8222-222222222222';
const today = '2026-12-22';

/** Testaufgabe; plannedDate/startMinute ergeben ihren (einen) Termin */
function task(over: Partial<TodoDto> & Partial<TaskSchedule>): TodoDto {
  const { plannedDate = null, startMinute = null, durationMinutes = null, ...rest } = over;
  return {
    id: over.title ?? 'x',
    title: 'x',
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
    createdAt: '2026-12-01T00:00:00.000Z',
    ...rest,
  };
}

const todos = [
  task({ title: 'Lodge', plannedDate: today, startMinute: 840, assigneeIds: [ME, YOU] }),
  task({ title: 'Steuer', plannedDate: '2026-12-27', dueDate: '2027-01-31', assigneeIds: [ME] }),
  task({ title: 'Rechnung', dueDate: '2026-12-20', assigneeIds: [YOU], projectId: 'p1' }),
  task({ title: 'Keller' }),
  task({ title: 'Alt', done: true, doneAt: '2026-12-21T10:00:00.000Z' }),
];
const projects = [{ id: 'p1', name: 'Haus' } as ProjectDto];
const titles = (filter: Parameters<typeof groupTasks>[1]) =>
  groupTasks(todos, filter, { today, meId: ME, projects }).map(
    (g) => `${g.title}: ${g.todos.map((t) => t.title).join(', ')}`,
  );

describe('groupTasks', () => {
  it('gliedert offene Aufgaben ohne Dopplung', () => {
    expect(titles('offen')).toEqual([
      'Heute: Rechnung, Lodge',
      'Geplant: Steuer',
      'Ohne Planung: Keller',
    ]);
  });

  it('filtert nach Personen', () => {
    expect(titles('meine')).toEqual(['Meine Aufgaben: Lodge, Steuer, Keller']);
    expect(titles('gemeinsam')).toEqual(['Gemeinsame Aufgaben: Lodge, Keller']);
  });

  it('trennt überfällig, geplant, ungeplant und erledigt', () => {
    expect(titles('ueberfaellig')).toEqual(['Überfällig: Rechnung']);
    expect(titles('geplant')).toEqual(['Geplant: Lodge, Steuer']);
    expect(titles('ungeplant')).toEqual(['Ungeplant: Rechnung, Keller']);
    expect(titles('erledigt')).toEqual(['Erledigt: Alt']);
  });

  it('gruppiert nach Projekt', () => {
    expect(titles('projekt')).toEqual(['Haus: Rechnung', 'Ohne Projekt: Lodge, Steuer, Keller']);
  });
});
