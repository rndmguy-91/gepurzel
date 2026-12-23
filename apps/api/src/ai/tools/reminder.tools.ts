import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import { reminderTitle, type ReminderCreate, type ReminderDto } from '@gepurzel/shared';
import { RemindersService } from '../../reminders/reminders.service';
import {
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

const MAX_RESULTS = 50;

function reminderView(r: ReminderDto, ctx: ToolContext) {
  return {
    id: r.id,
    text: reminderTitle(r),
    date: r.fireDate,
    time: r.fireMinute != null ? timeOf(r.fireMinute) : null,
    people: r.anchor.type === 'none' ? namesOf(r.personIds, ctx) : null,
    about: r.anchor.type === 'none' ? null : { type: r.anchor.type, title: r.anchor.title },
  };
}

/** Erinnerungen: über das bestehende Erinnerungssystem, kein zweites */
@Injectable()
export class ReminderTools implements ToolSet {
  constructor(private readonly reminders: RemindersService) {}

  tools() {
    return [
      defineTool({
        name: 'list_reminders',
        description: 'Anstehende Erinnerungen des Haushalts, optional zwischen zwei Tagen.',
        parameters: z.strictObject({ from: dayParam.nullable(), to: dayParam.nullable() }),
        kind: 'read',
        affects: [],
        execute: async (p, ctx) => {
          const all = (await this.reminders.list(ctx.householdId)).filter(
            (r) => (!p.from || r.fireDate >= p.from) && (!p.to || r.fireDate <= p.to),
          );
          return {
            data: {
              count: all.length,
              reminders: all.slice(0, MAX_RESULTS).map((r) => reminderView(r, ctx)),
              truncated: all.length > MAX_RESULTS,
            },
          };
        },
      }),

      defineTool({
        name: 'create_reminder',
        description:
          'Erinnerung anlegen. Eigenständig: text und date (optional time; ohne Uhrzeit gilt sie den ganzen Tag). An einer Aufgabe oder einem Termin (task_id oder event_id): entweder days_before/minutes_before relativ zu deren Zeitpunkt (verschiebt sich mit) oder ein festes date.',
        parameters: z.strictObject({
          text: z
            .string()
            .trim()
            .max(200)
            .nullable()
            .describe('Erinnerungstext, z. B. "Biotonne rausstellen"; bei Aufgabe/Termin optional'),
          date: dayParam.nullable().describe('Fester Tag der Erinnerung'),
          time: timeParam.nullable().describe('Uhrzeit; null = ganzer Tag'),
          people: peopleParam
            .nullable()
            .describe('Für wen (nur eigenständige Erinnerungen); null = alle im Haushalt'),
          task_id: idParam('der Aufgabe').nullable(),
          event_id: idParam('des Termins').nullable(),
          days_before: z.number().int().min(0).max(365).nullable(),
          minutes_before: z.number().int().min(0).max(10080).nullable(),
        }),
        kind: 'write',
        affects: ['reminders'],
        execute: async (p, ctx) => {
          if (p.task_id && p.event_id) {
            throw new ToolError('Entweder task_id oder event_id, nicht beides.');
          }
          const relative = p.days_before !== null || p.minutes_before !== null;
          if (relative && !p.task_id && !p.event_id) {
            throw new ToolError('"vorher" braucht eine Aufgabe oder einen Termin.');
          }
          if (!relative && !p.date) {
            throw new ToolError('Bitte einen Tag angeben oder nachfragen.');
          }
          const input: ReminderCreate = relative
            ? {
                kind: 'RELATIVE',
                offsetMinutes: p.minutes_before,
                offsetDays: p.minutes_before !== null ? null : p.days_before,
                atMinute: p.minutes_before !== null ? null : p.time ? minuteOf(p.time) : null,
              }
            : { kind: 'ABSOLUTE', date: p.date, atMinute: p.time ? minuteOf(p.time) : null };
          const saved = await this.reminders.create(
            ctx.householdId,
            ctx.userId,
            {
              ...input,
              text: p.text,
              todoId: p.task_id,
              eventId: p.event_id,
              personIds:
                p.task_id || p.event_id
                  ? []
                  : (resolvePeople(p.people, ctx)?.map((m) => m.id) ?? []),
            },
            'AI',
          );
          const view = reminderView(saved, ctx);
          return {
            data: { created: view },
            label: `Erinnerung „${view.text}“ am ${view.date.split('-').reverse().join('.')}`,
            references: [{ type: 'reminder', id: saved.id, action: 'created', title: view.text }],
          };
        },
      }),
    ];
  }
}
