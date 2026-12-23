import { describe, expect, it } from 'vitest';
import type { Member } from '@gepurzel/shared';
import { CalendarTools } from './calendar.tools';
import { HouseholdTools } from './household.tools';
import { MealTools } from './meal.tools';
import { ReminderTools } from './reminder.tools';
import { ShoppingTools } from './shopping.tools';
import { TaskTools } from './task.tools';
import { resolvePeople } from './tool-helpers';
import { ToolRegistry } from './tool.registry';
import type { ToolContext } from './tool.types';

const members: Member[] = [
  {
    id: 'u1',
    email: 'christoph@example.test',
    displayName: 'Christoph',
    emoji: null,
    role: 'OWNER',
  },
  { id: 'u2', email: 'jannik@example.test', displayName: 'Jannik', emoji: null, role: 'MEMBER' },
];
const ctx: ToolContext = {
  householdId: 'h1',
  userId: 'u1',
  role: 'MEMBER',
  members,
  timeZone: 'Europe/Berlin',
  now: new Date('2026-12-22T10:00:00Z'),
};

/** Registry mit echten Werkzeugen; die Fach-Services werden nur aufgezeichnet */
function registry() {
  const created: unknown[] = [];
  const todos = {
    list: async () => [],
    create: async (_h: string, _u: string, input: { title: string }) => {
      created.push(input);
      return {
        id: 't1',
        title: input.title,
        notes: null,
        slots: [],
        dueDate: null,
        assigneeIds: [],
        done: false,
      };
    },
  };
  const sets = [
    new HouseholdTools(),
    new TaskTools(todos as never),
    new CalendarTools({} as never, todos as never),
    new ShoppingTools({ list: async () => [] } as never, {} as never),
    new ReminderTools({} as never),
    new MealTools({} as never, {} as never, {} as never, {} as never, {} as never),
  ];
  return { registry: new ToolRegistry(sets), created };
}

/** Rekursiv prüfen, was OpenAI im strict-Modus verlangt */
function assertStrict(schema: Record<string, unknown>, path: string): void {
  for (const key of ['$schema', 'minLength', 'maxLength', 'pattern', 'format', 'default']) {
    expect(schema, `${path} enthält ${key}`).not.toHaveProperty(key);
  }
  if (schema['type'] === 'object') {
    expect(schema['additionalProperties'], `${path}: additionalProperties`).toBe(false);
    const props = Object.keys((schema['properties'] as object) ?? {});
    expect([...((schema['required'] as string[]) ?? [])].sort(), `${path}: required`).toEqual(
      props.sort(),
    );
  }
  for (const [key, value] of Object.entries(schema)) {
    if (Array.isArray(value)) {
      value.forEach(
        (v, i) => v && typeof v === 'object' && assertStrict(v, `${path}.${key}[${i}]`),
      );
    } else if (value && typeof value === 'object') {
      assertStrict(value as Record<string, unknown>, `${path}.${key}`);
    }
  }
}

describe('ToolRegistry', () => {
  it('liefert für jedes Werkzeug ein strict-taugliches Schema mit Beschreibung', () => {
    const definitions = registry().registry.definitions(ctx);
    expect(definitions.map((d) => d.name)).toEqual(
      expect.arrayContaining([
        'create_task',
        'create_event',
        'add_shopping_items',
        'create_reminder',
        'create_meal_plan_draft',
      ]),
    );
    for (const d of definitions) {
      expect(d.name).toMatch(/^[a-z_]+$/);
      expect(d.description.length).toBeGreaterThan(10);
      assertStrict(d.parameters, d.name);
    }
  });

  it('prüft Aufrufe des Modells, bevor etwas ausgeführt wird', async () => {
    const { registry: r, created } = registry();
    expect(await r.execute('gibt_es_nicht', '{}', ctx)).toMatchObject({ ok: false });
    expect(await r.execute('create_task', '{kaputt', ctx)).toMatchObject({ ok: false });
    const bad = await r.execute(
      'create_task',
      JSON.stringify({
        title: 'X',
        notes: null,
        people: null,
        date: 'morgen',
        start_time: null,
        duration_minutes: null,
        location: null,
        due_date: null,
      }),
      ctx,
    );
    expect(bad).toMatchObject({ ok: false, kind: 'write' });
    expect(bad.output).toContain('date');
    expect(created).toHaveLength(0);
  });

  it('gibt fachliche Fehler an das Modell weiter und führt gültige Aufrufe aus', async () => {
    const { registry: r, created } = registry();
    const timeWithoutDay = await r.execute(
      'create_task',
      JSON.stringify({
        title: 'Lodge',
        notes: null,
        people: null,
        date: null,
        start_time: '14:00',
        duration_minutes: null,
        location: null,
        due_date: null,
      }),
      ctx,
    );
    expect(JSON.parse(timeWithoutDay.output)).toEqual({ error: 'Eine Uhrzeit braucht ein Datum.' });

    const ok = await r.execute(
      'create_task',
      JSON.stringify({
        title: 'Lodge aufräumen',
        notes: null,
        people: ['ich'],
        date: '2026-12-26',
        start_time: '14:00',
        duration_minutes: 120,
        location: null,
        due_date: null,
      }),
      ctx,
    );
    expect(ok).toMatchObject({ ok: true, label: 'Aufgabe „Lodge aufräumen“ angelegt' });
    expect(ok.affects).toContain('todos');
    expect(created).toEqual([
      expect.objectContaining({
        assigneeIds: ['u1'],
        slots: [
          { plannedDate: '2026-12-26', startMinute: 14 * 60, durationMinutes: 120, location: null },
        ],
      }),
    ]);
  });
});

describe('resolvePeople', () => {
  it('erkennt ich, alle und Namen', () => {
    expect(resolvePeople(['ich'], ctx)?.map((m) => m.id)).toEqual(['u1']);
    expect(resolvePeople(['uns beide'], ctx)?.map((m) => m.id)).toEqual(['u1', 'u2']);
    expect(resolvePeople(['jannik', 'Christoph'], ctx)?.map((m) => m.id)).toEqual(['u2', 'u1']);
    expect(resolvePeople(null, ctx)).toBeNull();
  });

  it('rät nicht bei unbekannten oder unklaren Namen', () => {
    expect(() => resolvePeople(['Sam'], ctx)).toThrow(/niemanden namens „Sam“/);
    const twins = {
      ...ctx,
      members: [...members, { ...members[1]!, id: 'u3', displayName: 'Jana' }],
    };
    expect(() => resolvePeople(['Ja'], twins)).toThrow(/nicht eindeutig/);
  });
});
