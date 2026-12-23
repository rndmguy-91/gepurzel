import { createHash } from 'node:crypto';
import { BadRequestException, Injectable } from '@nestjs/common';
import {
  ICS_HORIZON_DAYS,
  icsImportSchema,
  MINUTES_PER_DAY,
  reminderFire,
  shiftDay,
  suggestColor,
  zonedDateTime,
  zonedDay,
  type IcsEntryStatus,
  type IcsImportInput,
  type IcsImportResult,
  type IcsPreview,
  type IcsPreviewEntry,
  type ImportSourceDto,
  type ReminderInput,
  type TodoColor,
} from '@gepurzel/shared';
import { InjectConfig } from '../config/config.module';
import type { Env } from '../config/env';
import { PrismaService } from '../prisma/prisma.service';
import { RemindersService } from '../reminders/reminders.service';
import { parseIcs, type IcsEntry } from './ics';

/** So weit zurück werden vergangene Einträge berücksichtigt, wenn gewünscht */
const PAST_DAYS = 2 * 366;
/** Höchstzahl Einträge in der Vorschau-Liste */
const PREVIEW_LIMIT = 500;

/** Ein Eintrag, wie er angelegt würde (nach den Einstellungen) */
type Planned = {
  entry: IcsEntry;
  title: string;
  allDay: boolean;
  date: string;
  startMinute: number | null;
  durationMinutes: number | null;
  start: Date;
  end: Date;
  color: TodoColor | null;
  reminders: ReminderInput[];
  hash: string;
  status: IcsEntryStatus;
  existingId: string | null;
};

const dayToDb = (day: string) => new Date(`${day}T00:00:00Z`);

@Injectable()
export class ImportService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly reminders: RemindersService,
    @InjectConfig() private readonly config: Env,
  ) {}

  private get timeZone() {
    return this.config.APP_TIMEZONE;
  }

  /** Datei lesen und anhand der Einstellungen planen – schreibt nichts */
  private async plan(householdId: string, raw: IcsImportInput) {
    const input = icsImportSchema.parse(raw);
    const today = zonedDay(new Date(), this.timeZone);
    let parsed;
    try {
      parsed = parseIcs(input.content, {
        timeZone: this.timeZone,
        from: shiftDay(today, -PAST_DAYS),
        to: shiftDay(today, ICS_HORIZON_DAYS),
      });
    } catch (error) {
      throw new BadRequestException((error as Error).message);
    }

    const categoryConfig = new Map(input.categories.map((c) => [c.key, c]));
    const excluded = new Set(input.excludeKeys);
    const keys = parsed.entries.map((e) => e.key);
    const existing =
      input.target === 'event'
        ? await this.prisma.calendarEvent.findMany({
            where: { householdId, externalKey: { in: keys } },
            select: { id: true, externalKey: true, externalHash: true },
          })
        : await this.prisma.todo.findMany({
            where: { householdId, externalKey: { in: keys } },
            select: { id: true, externalKey: true, externalHash: true },
          });
    const byKey = new Map(existing.map((e) => [e.externalKey!, e]));

    const planned: Planned[] = parsed.entries.map((entry) => {
      const allDay = input.allDay || entry.allDay;
      const startMinute = allDay ? null : entry.startMinute;
      const start = allDay ? zonedDateTime(entry.date, 0, this.timeZone) : entry.start;
      const end = allDay
        ? entry.allDay
          ? entry.end
          : zonedDateTime(shiftDay(entry.date, 1), 0, this.timeZone)
        : entry.end;
      // Für Aufgaben: Dauer bis höchstens Mitternacht, ganztägig ohne Dauer
      const minutes = Math.round((end.getTime() - start.getTime()) / 60_000);
      const durationMinutes =
        startMinute === null || minutes <= 0
          ? null
          : Math.min(minutes, MINUTES_PER_DAY - startMinute);

      const category = categoryConfig.get(entry.category);
      const color = category?.color ?? null;
      const reminderText = category?.reminderText || null;
      const reminders = input.reminders.map((r): ReminderInput => ({
        ...r,
        id: undefined,
        text: r.text || reminderText,
        // Termin + Aufgabe: bezogen auf ihren Termin; nur Aufgabe: auf die Fälligkeit
        slotIndex: input.target === 'both' && r.kind === 'RELATIVE' ? 0 : null,
      }));

      // Prüfsumme über alles, was aus der Datei übernommen wird
      const hash = createHash('sha1')
        .update(
          JSON.stringify([
            entry.title,
            entry.description,
            entry.location,
            allDay,
            start.toISOString(),
            end.toISOString(),
          ]),
        )
        .digest('hex');

      const found = byKey.get(entry.key);
      let status: IcsEntryStatus;
      if (category?.include === false || excluded.has(entry.key)) status = 'excluded';
      else if (found) status = found.externalHash === hash ? 'unchanged' : 'changed';
      else if (!input.includePast && entry.date < today) status = 'past';
      else status = 'new';

      return {
        entry,
        title: entry.title,
        allDay,
        date: entry.date,
        startMinute,
        durationMinutes,
        start,
        end,
        color,
        reminders,
        hash,
        status,
        existingId: found?.id ?? null,
      };
    });
    return { input, parsed, planned };
  }

  async preview(householdId: string, raw: IcsImportInput): Promise<IcsPreview> {
    const { parsed, planned } = await this.plan(householdId, raw);
    const counts = { new: 0, unchanged: 0, changed: 0, past: 0, excluded: 0, invalid: 0 };
    for (const p of planned) counts[p.status] += 1;
    counts.invalid = parsed.problems.length;

    const categories = new Map<string, number>();
    for (const p of planned)
      categories.set(p.entry.category, (categories.get(p.entry.category) ?? 0) + 1);

    const entries: IcsPreviewEntry[] = planned.slice(0, PREVIEW_LIMIT).map((p) => ({
      key: p.entry.key,
      title: p.title,
      category: p.entry.category,
      date: p.date,
      startMinute: p.startMinute,
      durationMinutes: p.durationMinutes,
      status: p.status,
      color: p.color,
      reminders: p.reminders.flatMap((r) => {
        const fire = reminderFire(r, { day: p.date, startMinute: p.startMinute }, this.timeZone);
        return fire
          ? [{ fireDate: fire.fireDate, fireMinute: fire.fireMinute, text: r.text || p.title }]
          : [];
      }),
    }));

    return {
      calendarName: parsed.calendarName,
      counts,
      categories: [...categories]
        .map(([key, count]) => ({ key, count, suggestedColor: suggestColor(key) }))
        .sort((a, b) => b.count - a.count || a.key.localeCompare(b.key)),
      entries,
      truncated: planned.length > PREVIEW_LIMIT,
      problems: parsed.problems,
    };
  }

  /**
   * Import nach Bestätigung: neue Einträge anlegen, geänderte (falls gewünscht) aktualisieren.
   * Aktualisiert werden nur Inhalte aus der Datei (Titel, Zeit, Ort, Notiz) – nie erledigt,
   * Zuständige, Farbe oder Erinnerungen, die jemand von Hand geändert hat.
   */
  async commit(householdId: string, userId: string, raw: IcsImportInput): Promise<IcsImportResult> {
    const { input, planned } = await this.plan(householdId, raw);
    const members = await this.prisma.membership.findMany({
      where: { householdId },
      select: { userId: true },
    });
    const everyone = members.map((m) => m.userId);
    const result = { created: 0, updated: 0, unchanged: 0, skipped: 0 };

    const sourceId = await this.prisma.$transaction(
      async (tx) => {
        const existingSource = await tx.importSource.findFirst({
          where: { householdId, name: input.sourceName },
        });
        const source = existingSource
          ? await tx.importSource.update({
              where: { id: existingSource.id },
              data: {
                lastImportedAt: new Date(),
                fileName: input.fileName ?? existingSource.fileName,
              },
            })
          : await tx.importSource.create({
              data: {
                householdId,
                name: input.sourceName,
                fileName: input.fileName ?? null,
                createdById: userId,
              },
            });

        for (const p of planned) {
          const fields = {
            title: p.title,
            notes: p.entry.description,
            externalHash: p.hash,
          };
          if (p.status === 'unchanged') {
            result.unchanged += 1;
            continue;
          }
          if (
            p.status === 'excluded' ||
            p.status === 'past' ||
            (p.status === 'changed' && !input.updateChanged)
          ) {
            result.skipped += 1;
            continue;
          }

          if (input.target === 'event') {
            const eventFields = {
              ...fields,
              location: p.entry.location,
              startsAt: p.start,
              endsAt: p.end,
              allDay: p.allDay,
            };
            if (p.status === 'changed' && p.existingId) {
              await tx.calendarEvent.update({ where: { id: p.existingId }, data: eventFields });
              await this.reminders.recompute(tx, { eventId: p.existingId });
              result.updated += 1;
            } else {
              const created = await tx.calendarEvent.create({
                data: {
                  ...eventFields,
                  householdId,
                  participantIds: everyone,
                  color: p.color,
                  createdById: userId,
                  importSourceId: source.id,
                  externalKey: p.entry.key,
                },
              });
              if (p.reminders.length) {
                await this.reminders.replace(
                  tx,
                  householdId,
                  userId,
                  { eventId: created.id },
                  p.reminders,
                  'EXTERNAL',
                );
              }
              result.created += 1;
            }
          } else if (input.target === 'task') {
            // Nur Aufgabe: fällig am Tag des Eintrags, nicht eingeplant
            const taskFields = { ...fields, dueDate: dayToDb(p.date) };
            if (p.status === 'changed' && p.existingId) {
              await tx.todo.update({ where: { id: p.existingId }, data: taskFields });
              await this.reminders.recompute(tx, { todoId: p.existingId });
              result.updated += 1;
            } else {
              const created = await tx.todo.create({
                data: {
                  ...taskFields,
                  householdId,
                  color: p.color,
                  source: 'EXTERNAL',
                  createdById: userId,
                  importSourceId: source.id,
                  externalKey: p.entry.key,
                },
              });
              if (p.reminders.length) {
                await this.reminders.replace(
                  tx,
                  householdId,
                  userId,
                  { todoId: created.id, slotIds: [] },
                  p.reminders,
                  'EXTERNAL',
                );
              }
              result.created += 1;
            }
          } else {
            const slot = {
              plannedDate: dayToDb(p.date),
              startMinute: p.startMinute,
              durationMinutes: p.durationMinutes,
              location: p.entry.location,
            };
            if (p.status === 'changed' && p.existingId) {
              await tx.todo.update({ where: { id: p.existingId }, data: fields });
              // Termin der importierten Aufgabe: den ersten anpassen (Erinnerungen hängen daran)
              const first = await tx.todoSlot.findFirst({
                where: { todoId: p.existingId },
                orderBy: { plannedDate: 'asc' },
              });
              if (first) await tx.todoSlot.update({ where: { id: first.id }, data: slot });
              else await tx.todoSlot.create({ data: { ...slot, todoId: p.existingId } });
              await this.reminders.recompute(tx, { todoId: p.existingId });
              result.updated += 1;
            } else {
              const created = await tx.todo.create({
                data: {
                  ...fields,
                  householdId,
                  color: p.color,
                  source: 'EXTERNAL',
                  createdById: userId,
                  importSourceId: source.id,
                  externalKey: p.entry.key,
                  slots: { create: [slot] },
                },
                include: { slots: true },
              });
              if (p.reminders.length) {
                await this.reminders.replace(
                  tx,
                  householdId,
                  userId,
                  { todoId: created.id, slotIds: created.slots.map((s) => s.id) },
                  p.reminders,
                  'EXTERNAL',
                );
              }
              result.created += 1;
            }
          }
        }
        return source.id;
      },
      { timeout: 120_000, maxWait: 10_000 },
    );
    return { sourceId, ...result };
  }

  async sources(householdId: string): Promise<ImportSourceDto[]> {
    const rows = await this.prisma.importSource.findMany({
      where: { householdId },
      orderBy: { lastImportedAt: 'desc' },
      include: { _count: { select: { events: true, todos: true } } },
    });
    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      kind: r.kind,
      fileName: r.fileName,
      lastImportedAt: r.lastImportedAt.toISOString(),
      events: r._count.events,
      todos: r._count.todos,
    }));
  }
}
