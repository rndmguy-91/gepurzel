import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import { MINUTES_PER_DAY, type AiReference, type TaskSlot, type TodoDto } from '@gepurzel/shared';
import { TodosService } from '../../todos/todos.service';
import {
  dayParam,
  idParam,
  minuteOf,
  namesOf,
  peopleParam,
  resolvePeople,
  timeOf,
  timeParam,
  today,
} from './tool-helpers';
import { defineTool, ToolError, type ToolContext, type ToolSet } from './tool.types';

const MAX_RESULTS = 50;

const durationParam = z
  .number()
  .int()
  .min(5)
  .max(MINUTES_PER_DAY)
  .describe('Dauer in Minuten, z. B. 120 für zwei Stunden');

const taskReference = (todo: TodoDto, action: AiReference['action']): AiReference => ({
  type: 'task',
  id: todo.id,
  action,
  title: todo.title,
});

const locationParam = z
  .string()
  .max(300)
  .describe('Ort des Termins, z. B. "Baumarkt"; null = nicht angegeben');

function slotView(slot: TaskSlot) {
  return {
    date: slot.plannedDate,
    location: slot.location ?? null,
    start: slot.startMinute != null ? timeOf(slot.startMinute) : null,
    end:
      slot.startMinute != null && slot.durationMinutes != null
        ? timeOf(Math.min(slot.startMinute + slot.durationMinutes, MINUTES_PER_DAY - 1))
        : null,
  };
}

/** Kompakte Sicht auf eine Aufgabe für das Modell (keine internen Felder) */
export function taskView(todo: TodoDto, ctx: ToolContext) {
  const day = today(ctx);
  const lastSlot = todo.slots.at(-1)?.plannedDate ?? null;
  return {
    id: todo.id,
    title: todo.title,
    done: todo.done,
    people: namesOf(todo.assigneeIds, ctx),
    planned: todo.slots.map(slotView),
    dueDate: todo.dueDate,
    overdue: !todo.done && todo.dueDate !== null && todo.dueDate < day,
    missedPlanning: !todo.done && lastSlot !== null && lastSlot < day,
    notes: todo.notes ? todo.notes.slice(0, 200) : null,
  };
}

function slotFrom(
  date: string | null,
  startTime: string | null,
  duration: number | null,
  location: string | null,
): TaskSlot | null {
  if (!date) {
    if (startTime || duration) throw new ToolError('Eine Uhrzeit braucht ein Datum.');
    if (location) throw new ToolError('Ein Ort gehört zu einem Termin und braucht ein Datum.');
    return null;
  }
  if (duration && !startTime) throw new ToolError('Eine Dauer braucht eine Startzeit.');
  const startMinute = startTime ? minuteOf(startTime) : null;
  if (startMinute !== null && duration && startMinute + duration > MINUTES_PER_DAY) {
    throw new ToolError('Der Zeitraum geht über Mitternacht hinaus. Bitte früher beginnen.');
  }
  return { plannedDate: date, startMinute, durationMinutes: duration ?? null, location };
}

/** Aufgaben: abrufen, anlegen, einplanen, zuweisen */
@Injectable()
export class TaskTools implements ToolSet {
  constructor(private readonly todos: TodosService) {}

  private async find(id: string, ctx: ToolContext): Promise<TodoDto> {
    const todo = (await this.todos.list(ctx.householdId)).find((t) => t.id === id);
    if (!todo) throw new ToolError('Aufgabe nicht gefunden. Erst mit list_tasks suchen.');
    return todo;
  }

  tools() {
    return [
      defineTool({
        name: 'list_tasks',
        description:
          'Aufgaben des Haushalts abrufen. Mit from/to: Aufgaben, die in diesem Zeitraum eingeplant oder fällig sind, dazu überfällige und verpasste offene Aufgaben (wenn der Zeitraum heute einschließt). Ohne Zeitraum: alle offenen Aufgaben.',
        parameters: z.strictObject({
          from: dayParam.nullable(),
          to: dayParam.nullable(),
          person: z
            .string()
            .max(80)
            .nullable()
            .describe('Nur Aufgaben dieser Person ("ich" oder Name); null = alle'),
          search: z.string().max(100).nullable().describe('Teil des Titels, null = alle'),
          include_unplanned: z
            .boolean()
            .describe('Auch Aufgaben ohne Datum zeigen (bei Zeitraum sonst ausgeblendet)'),
          include_done: z.boolean().describe('Auch kürzlich erledigte Aufgaben'),
        }),
        kind: 'read',
        affects: [],
        execute: async (p, ctx) => {
          const day = today(ctx);
          const person = p.person ? resolvePeople([p.person], ctx)?.[0] : undefined;
          const search = p.search?.toLocaleLowerCase('de');
          const all = await this.todos.list(ctx.householdId);
          const matches = all.filter((t) => {
            if (t.done && !p.include_done) return false;
            if (person && t.assigneeIds.length > 0 && !t.assigneeIds.includes(person.id)) {
              return false;
            }
            if (search && !t.title.toLocaleLowerCase('de').includes(search)) return false;
            const dates = [...t.slots.map((s) => s.plannedDate), ...(t.dueDate ? [t.dueDate] : [])];
            if (dates.length === 0) return p.include_unplanned || (!p.from && !p.to);
            if (!p.from && !p.to) return true;
            const from = p.from ?? '0000-01-01';
            const to = p.to ?? '9999-12-31';
            if (dates.some((d) => d >= from && d <= to)) return true;
            // Liegengeblieben: offen und vor dem Zeitraum fällig bzw. eingeplant
            return !t.done && from <= day && dates.every((d) => d < from);
          });
          return {
            data: {
              today: day,
              count: matches.length,
              tasks: matches.slice(0, MAX_RESULTS).map((t) => taskView(t, ctx)),
              truncated: matches.length > MAX_RESULTS,
            },
          };
        },
      }),

      defineTool({
        name: 'create_task',
        description:
          'Neue Aufgabe anlegen. Optional einplanen (date, start_time, duration_minutes) und/oder eine Fälligkeit (due_date) setzen; Planung und Fälligkeit sind unabhängig. Mit Datum und Uhrzeit erscheint sie automatisch im Kalender.',
        parameters: z.strictObject({
          title: z
            .string()
            .trim()
            .min(1)
            .max(200)
            .describe('Kurzer Titel, z. B. "Wohnzimmer aufräumen"'),
          notes: z.string().max(2000).nullable(),
          people: peopleParam.nullable(),
          date: dayParam.nullable().describe('Geplanter Tag (YYYY-MM-DD) oder null'),
          start_time: timeParam.nullable(),
          duration_minutes: durationParam.nullable(),
          location: locationParam.nullable(),
          due_date: dayParam.nullable().describe('Fälligkeit (YYYY-MM-DD) oder null'),
        }),
        kind: 'write',
        affects: ['todos', 'events', 'reminders'],
        execute: async (p, ctx) => {
          const slot = slotFrom(p.date, p.start_time, p.duration_minutes, p.location);
          const people = resolvePeople(p.people, ctx);
          const todo = await this.todos.create(
            ctx.householdId,
            ctx.userId,
            {
              title: p.title,
              notes: p.notes,
              slots: slot ? [slot] : [],
              dueDate: p.due_date,
              assigneeIds: people?.map((m) => m.id) ?? [],
            },
            'AI',
          );
          return {
            data: { created: taskView(todo, ctx) },
            label: `Aufgabe „${todo.title}“ angelegt`,
            references: [taskReference(todo, 'created')],
          };
        },
      }),

      defineTool({
        name: 'schedule_task',
        description:
          'Eine bestehende Aufgabe einplanen oder umplanen. mode "replace" ersetzt alle bisherigen Termine der Aufgabe, "add" fügt einen weiteren hinzu. Die Fälligkeit bleibt unverändert.',
        parameters: z.strictObject({
          task_id: idParam('der Aufgabe'),
          date: dayParam,
          start_time: timeParam.nullable(),
          duration_minutes: durationParam.nullable(),
          location: locationParam.nullable(),
          mode: z.enum(['replace', 'add']),
        }),
        kind: 'write',
        affects: ['todos', 'events', 'reminders'],
        execute: async (p, ctx) => {
          const todo = await this.find(p.task_id, ctx);
          const slot = slotFrom(
            p.date,
            p.start_time,
            p.duration_minutes,
            // Umplanen ohne neuen Ort: der bisherige bleibt
            p.location ?? (p.mode === 'replace' ? (todo.slots[0]?.location ?? null) : null),
          )!;
          const slots = p.mode === 'add' ? [...todo.slots, slot] : [slot];
          const saved = await this.todos.update(ctx.householdId, ctx.userId, todo.id, { slots });
          return {
            data: { updated: taskView(saved, ctx) },
            label: `„${saved.title}“ eingeplant`,
            references: [taskReference(saved, 'updated')],
          };
        },
      }),

      defineTool({
        name: 'assign_task',
        description:
          'Zuständige Personen einer bestehenden Aufgabe festlegen (ersetzt die bisherigen).',
        parameters: z.strictObject({
          task_id: idParam('der Aufgabe'),
          people: peopleParam.min(1),
        }),
        kind: 'write',
        affects: ['todos', 'events'],
        execute: async (p, ctx) => {
          const todo = await this.find(p.task_id, ctx);
          const people = resolvePeople(p.people, ctx) ?? [];
          const saved = await this.todos.update(ctx.householdId, ctx.userId, todo.id, {
            assigneeIds: people.map((m) => m.id),
          });
          return {
            data: { updated: taskView(saved, ctx) },
            label: `„${saved.title}“ zugewiesen: ${people.map((m) => m.displayName).join(', ')}`,
            references: [taskReference(saved, 'updated')],
          };
        },
      }),
    ];
  }
}
