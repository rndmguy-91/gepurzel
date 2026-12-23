import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import {
  zonedDateTime,
  zonedDay,
  zonedMinute,
  type AiReference,
  type CalendarEventDto,
} from '@gepurzel/shared';
import { EventsService } from '../../calendar/events.service';
import { TodosService } from '../../todos/todos.service';
import { taskView } from './task.tools';
import {
  addDays,
  dayParam,
  idParam,
  minuteOf,
  namesOf,
  peopleParam,
  resolvePeople,
  timeOf,
  timeParam,
} from './tool-helpers';
import { defineTool, ToolError, type ToolContext, type ToolSet } from './tool.types';

/** Längster Zeitraum, den das Modell auf einmal abfragen kann */
const MAX_RANGE_DAYS = 31;

const eventReference = (event: CalendarEventDto, action: AiReference['action']): AiReference => ({
  type: 'event',
  id: event.id,
  action,
  title: event.title,
});

function eventView(event: CalendarEventDto, ctx: ToolContext) {
  const start = new Date(event.startsAt);
  const end = new Date(event.endsAt);
  return {
    id: event.id,
    title: event.title,
    date: zonedDay(start, ctx.timeZone),
    allDay: event.allDay,
    start: event.allDay ? null : timeOf(zonedMinute(start, ctx.timeZone)),
    end: event.allDay ? null : timeOf(zonedMinute(end, ctx.timeZone)),
    endDate: zonedDay(end, ctx.timeZone),
    people: namesOf(event.participantIds, ctx),
    location: event.location,
  };
}

/** Kalender: Termine und eingeplante Aufgaben abrufen, Termine anlegen */
@Injectable()
export class CalendarTools implements ToolSet {
  constructor(
    private readonly events: EventsService,
    private readonly todos: TodosService,
  ) {}

  tools() {
    return [
      defineTool({
        name: 'list_calendar',
        description: `Termine und eingeplante Aufgaben zwischen zwei Tagen (einschließlich, höchstens ${MAX_RANGE_DAYS} Tage). Nutzen, um Fragen zum Kalender zu beantworten und freie Zeiten zu finden.`,
        parameters: z.strictObject({ from: dayParam, to: dayParam }),
        kind: 'read',
        affects: [],
        execute: async (p, ctx) => {
          if (p.from > p.to) throw new ToolError('"from" liegt nach "to".');
          if (p.to > addDays(p.from, MAX_RANGE_DAYS - 1)) {
            throw new ToolError(`Bitte höchstens ${MAX_RANGE_DAYS} Tage auf einmal abfragen.`);
          }
          const [events, tasks] = await Promise.all([
            this.events.list(
              ctx.householdId,
              zonedDateTime(p.from, 0, ctx.timeZone),
              zonedDateTime(addDays(p.to, 1), 0, ctx.timeZone),
            ),
            this.todos.scheduled(ctx.householdId, p.from, p.to),
          ]);
          return {
            data: {
              events: events.map((e) => eventView(e, ctx)),
              scheduledTasks: tasks.map((t) => taskView(t, ctx)),
            },
          };
        },
      }),

      defineTool({
        name: 'create_event',
        description:
          'Neuen Kalendertermin anlegen (ohne Häkchen). Für etwas, das erledigt werden muss, stattdessen create_task mit Datum und Uhrzeit nutzen. Ganztägig: all_day true und keine Uhrzeiten.',
        parameters: z.strictObject({
          title: z.string().trim().min(1).max(200),
          date: dayParam.describe('Tag des Beginns (YYYY-MM-DD)'),
          all_day: z.boolean(),
          start_time: timeParam.nullable(),
          end_time: timeParam.nullable().describe('Ende HH:MM; null = eine Stunde nach Beginn'),
          end_date: dayParam
            .nullable()
            .describe('Letzter Tag bei mehrtägigen Terminen, sonst null'),
          people: peopleParam.nullable().describe('Beteiligte; null = die fragende Person'),
          location: z.string().max(300).nullable(),
          notes: z.string().max(2000).nullable(),
        }),
        kind: 'write',
        affects: ['events', 'reminders'],
        execute: async (p, ctx) => {
          const people = resolvePeople(p.people, ctx);
          const participantIds = people?.map((m) => m.id) ?? [ctx.userId];
          const lastDay = p.end_date ?? p.date;
          if (lastDay < p.date) throw new ToolError('Das Ende liegt vor dem Beginn.');
          let startsAt: Date;
          let endsAt: Date;
          if (p.all_day) {
            startsAt = zonedDateTime(p.date, 0, ctx.timeZone);
            endsAt = zonedDateTime(addDays(lastDay, 1), 0, ctx.timeZone);
          } else {
            if (!p.start_time) {
              throw new ToolError('Ohne Uhrzeit bitte all_day: true setzen oder nachfragen.');
            }
            startsAt = zonedDateTime(p.date, minuteOf(p.start_time), ctx.timeZone);
            endsAt = p.end_time
              ? zonedDateTime(lastDay, minuteOf(p.end_time), ctx.timeZone)
              : new Date(startsAt.getTime() + 60 * 60_000);
            if (endsAt <= startsAt) throw new ToolError('Das Ende liegt vor dem Beginn.');
          }
          const event = await this.events.create(ctx.householdId, ctx.userId, {
            title: p.title,
            startsAt: startsAt.toISOString(),
            endsAt: endsAt.toISOString(),
            allDay: p.all_day,
            participantIds,
            location: p.location,
            notes: p.notes,
          });
          return {
            data: { created: eventView(event, ctx) },
            label: `Termin „${event.title}“ angelegt`,
            references: [eventReference(event, 'created')],
          };
        },
      }),

      defineTool({
        name: 'update_event',
        description:
          'Einen bestehenden Kalendertermin verschieben oder Zeit und Ort ändern. Die ID kommt aus list_calendar. Was null ist, bleibt; ohne end_time bleibt die Dauer. Für Aufgaben stattdessen schedule_task.',
        parameters: z.strictObject({
          event_id: idParam('des Termins'),
          date: dayParam.nullable().describe('Neuer Tag (YYYY-MM-DD) oder null'),
          start_time: timeParam.nullable().describe('Neuer Beginn HH:MM oder null'),
          end_time: timeParam.nullable().describe('Neues Ende HH:MM am selben Tag oder null'),
          location: z.string().max(300).nullable().describe('Neuer Ort oder null'),
        }),
        kind: 'write',
        affects: ['events', 'reminders'],
        execute: async (p, ctx) => {
          const [before] = await this.events.byIds(ctx.householdId, [p.event_id]);
          if (!before) throw new ToolError('Termin nicht gefunden. Erst mit list_calendar suchen.');
          if (!p.date && !p.start_time && !p.end_time && p.location === null) {
            throw new ToolError('Es wurde keine Änderung angegeben.');
          }
          const oldStart = new Date(before.startsAt);
          const oldEnd = new Date(before.endsAt);
          const oldDay = zonedDay(oldStart, ctx.timeZone);
          const day = p.date ?? oldDay;
          let startsAt: Date;
          let endsAt: Date;
          let allDay = before.allDay;
          if (before.allDay && !p.start_time) {
            if (p.end_time) throw new ToolError('Ein Ende braucht auch einen Beginn.');
            // Ganztägig: gleich viele Tage ab dem neuen Tag
            const days = Math.round((oldEnd.getTime() - oldStart.getTime()) / 86_400_000);
            startsAt = zonedDateTime(day, 0, ctx.timeZone);
            endsAt = zonedDateTime(addDays(day, days), 0, ctx.timeZone);
          } else {
            const start = p.start_time
              ? minuteOf(p.start_time)
              : zonedMinute(oldStart, ctx.timeZone);
            const length = before.allDay ? 60 * 60_000 : oldEnd.getTime() - oldStart.getTime();
            allDay = false;
            startsAt = zonedDateTime(day, start, ctx.timeZone);
            endsAt = p.end_time
              ? zonedDateTime(day, minuteOf(p.end_time), ctx.timeZone)
              : new Date(startsAt.getTime() + length);
            if (endsAt <= startsAt) throw new ToolError('Das Ende liegt vor dem Beginn.');
          }
          const event = await this.events.update(ctx.householdId, ctx.userId, before.id, {
            title: before.title,
            notes: before.notes,
            participantIds: before.participantIds,
            location: p.location ?? before.location,
            startsAt: startsAt.toISOString(),
            endsAt: endsAt.toISOString(),
            allDay,
          });
          return {
            data: { updated: eventView(event, ctx) },
            label: `Termin „${event.title}“ geändert`,
            references: [eventReference(event, 'updated')],
          };
        },
      }),
    ];
  }
}
