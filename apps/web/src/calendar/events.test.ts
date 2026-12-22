import { describe, expect, it } from 'vitest';
import { eventsByDay } from './events';

const event = (id: string, start: Date, end: Date, allDay = false) => ({
  type: 'event' as const,
  id,
  key: `event:${id}`,
  title: id,
  start,
  end,
  personIds: ['a'],
  allDay,
  done: false,
  occupies: true,
  slot: 0,
});

describe('eventsByDay', () => {
  it('zeigt mehrtägige Termine an jedem Tag, aber nicht am Tag nach dem exklusiven Ende', () => {
    const map = eventsByDay([
      event('urlaub', new Date(2026, 11, 24), new Date(2026, 11, 27), true),
      event('kino', new Date(2026, 11, 25, 20), new Date(2026, 11, 25, 22)),
    ]);
    expect(map.get('2026-12-24')?.map((e) => e.id)).toEqual(['urlaub']);
    expect(map.get('2026-12-25')?.map((e) => e.id)).toEqual(['urlaub', 'kino']);
    expect(map.get('2026-12-26')?.map((e) => e.id)).toEqual(['urlaub']);
    expect(map.has('2026-12-27')).toBe(false);
  });
});
