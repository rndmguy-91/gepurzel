import { randomUUID } from 'node:crypto';
import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import {
  calendarEventInputSchema,
  eventEntrySchema,
  type CalendarEventDto,
  type CalendarEventInput,
  type EventEntryDto,
  type EventEntryInput,
  type TodoColor,
} from '@gepurzel/shared';
import { assertHouseholdMembers } from '../common/household-members';
import type { EventFields } from '../google/google-api';
import { GoogleService } from '../google/google.service';
import { PrismaService } from '../prisma/prisma.service';
import { RemindersService } from '../reminders/reminders.service';

type EventRow = {
  id: string;
  color: string | null;
  importSourceId: string | null;
  title: string;
  notes: string | null;
  location: string | null;
  startsAt: Date;
  endsAt: Date;
  allDay: boolean;
  participantIds: string[];
  googleEventId: string | null;
  groupId: string | null;
};

export function toEventDto(row: EventRow): CalendarEventDto {
  return {
    id: row.id,
    title: row.title,
    notes: row.notes,
    location: row.location,
    startsAt: row.startsAt.toISOString(),
    endsAt: row.endsAt.toISOString(),
    allDay: row.allDay,
    participantIds: row.participantIds,
    source: row.googleEventId ? 'google' : row.importSourceId ? 'import' : 'local',
    color: row.color as TodoColor | null,
    groupId: row.groupId,
  };
}

@Injectable()
export class EventsService {
  private readonly logger = new Logger(EventsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly google: GoogleService,
    private readonly reminders: RemindersService,
  ) {}

  async list(householdId: string, from: Date, to: Date): Promise<CalendarEventDto[]> {
    const rows = await this.prisma.calendarEvent.findMany({
      where: { householdId, startsAt: { lt: to }, endsAt: { gt: from } },
      orderBy: { startsAt: 'asc' },
      take: 2000,
    });
    return rows.map(toEventDto);
  }

  async byIds(householdId: string, ids: string[]): Promise<CalendarEventDto[]> {
    if (ids.length === 0) return [];
    const rows = await this.prisma.calendarEvent.findMany({
      where: { householdId, id: { in: ids } },
    });
    return rows.map(toEventDto);
  }

  private fields(input: ReturnType<typeof calendarEventInputSchema.parse>): EventFields {
    return {
      title: input.title,
      notes: input.notes ?? null,
      location: input.location ?? null,
      startsAt: new Date(input.startsAt),
      endsAt: new Date(input.endsAt),
      allDay: input.allDay,
    };
  }

  async create(
    householdId: string,
    userId: string,
    raw: CalendarEventInput,
  ): Promise<CalendarEventDto> {
    const input = calendarEventInputSchema.parse(raw);
    await assertHouseholdMembers(this.prisma, householdId, input.participantIds);
    const fields = this.fields(input);
    const link = input.syncToGoogle ? await this.google.pushCreate(userId, fields) : null;
    const row = await this.prisma.$transaction(async (tx) => {
      const created = await tx.calendarEvent.create({
        data: {
          ...fields,
          householdId,
          participantIds: input.participantIds,
          color: input.color ?? null,
          createdById: userId,
          ...(link ?? {}),
        },
      });
      if (input.reminders?.length) {
        await this.reminders.replace(
          tx,
          householdId,
          userId,
          { eventId: created.id },
          input.reminders,
        );
      }
      return created;
    });
    return toEventDto(row);
  }

  private async find(householdId: string, id: string) {
    const row = await this.prisma.calendarEvent.findFirst({ where: { id, householdId } });
    if (!row) throw new NotFoundException('Termin nicht gefunden');
    return row;
  }

  async update(
    householdId: string,
    userId: string,
    id: string,
    raw: CalendarEventInput,
  ): Promise<CalendarEventDto> {
    const input = calendarEventInputSchema.parse(raw);
    const existing = await this.find(householdId, id);
    await assertHouseholdMembers(this.prisma, householdId, input.participantIds);
    const fields = this.fields(input);
    if (existing.googleConnectionId && existing.googleEventId) {
      await this.google.pushUpdate(existing.googleConnectionId, existing.googleEventId, fields);
    }
    const row = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.calendarEvent.update({
        where: { id },
        data: {
          ...fields,
          participantIds: input.participantIds,
          ...(input.color !== undefined ? { color: input.color } : {}),
        },
      });
      // Erinnerungen ersetzen, wenn mitgeschickt; sonst nur mit dem Termin mitwandern lassen
      if (input.reminders) {
        await this.reminders.replace(tx, householdId, userId, { eventId: id }, input.reminders);
      } else {
        await this.reminders.recompute(tx, { eventId: id });
      }
      return updated;
    });
    return toEventDto(row);
  }

  async remove(householdId: string, id: string): Promise<void> {
    const existing = await this.find(householdId, id);
    if (existing.googleConnectionId && existing.googleEventId) {
      await this.google.pushDelete(existing.googleConnectionId, existing.googleEventId);
    }
    await this.prisma.calendarEvent.delete({ where: { id } });
  }

  // ---------- Eintrag mit mehreren Terminen ----------

  /** Alle Termine des Eintrags, zu dem `id` gehört (ein einzelner Termin ist einer für sich) */
  private async entryRows(householdId: string, id: string) {
    const row = await this.find(householdId, id);
    if (!row.groupId) return [row];
    return this.prisma.calendarEvent.findMany({
      where: { householdId, groupId: row.groupId },
      orderBy: [{ startsAt: 'asc' }, { createdAt: 'asc' }],
    });
  }

  async entry(householdId: string, id: string): Promise<EventEntryDto> {
    const rows = await this.entryRows(householdId, id);
    const reminders = await Promise.all(
      rows.map((row) => this.reminders.list(householdId, { eventId: row.id })),
    );
    return { events: rows.map(toEventDto), reminders: reminders.flat() };
  }

  /**
   * Eintrag anlegen oder ändern: Titel, Notiz und Personen gehen an alle Termine, fehlende
   * Termine werden entfernt, neue kommen dazu. In der Datenbank alles oder nichts.
   */
  async saveEntry(
    householdId: string,
    userId: string,
    raw: EventEntryInput,
  ): Promise<CalendarEventDto[]> {
    const input = eventEntrySchema.parse(raw);
    await assertHouseholdMembers(this.prisma, householdId, input.participantIds);
    const known = input.id ? await this.entryRows(householdId, input.id) : [];
    const byId = new Map(known.map((row) => [row.id, row]));
    const listed = new Set<string>();
    for (const { id } of input.events) {
      if (!id) continue;
      if (!byId.has(id) || listed.has(id)) {
        throw new BadRequestException('Ein Termin gehört nicht zu diesem Eintrag');
      }
      listed.add(id);
    }
    const removed = known.filter((row) => !listed.has(row.id));
    const items = input.events.map((e) => ({
      id: e.id,
      reminders: e.reminders,
      fields: {
        title: input.title,
        notes: input.notes ?? null,
        location: e.location ?? null,
        startsAt: new Date(e.startsAt),
        endsAt: new Date(e.endsAt),
        allDay: e.allDay,
      } satisfies EventFields,
    }));

    // Mit Google verbundene Termine zuerst dort ändern (wie bei einzelnen Terminen)
    for (const item of items) {
      const row = item.id ? byId.get(item.id) : undefined;
      if (row?.googleConnectionId && row.googleEventId) {
        await this.google.pushUpdate(row.googleConnectionId, row.googleEventId, item.fields);
      }
    }
    for (const row of removed) {
      if (row.googleConnectionId && row.googleEventId) {
        await this.google.pushDelete(row.googleConnectionId, row.googleEventId);
      }
    }

    const groupId =
      items.length > 1 ? (known.find((row) => row.groupId)?.groupId ?? randomUUID()) : null;
    const rows = await this.prisma.$transaction(async (tx) => {
      const saved = [];
      for (const item of items) {
        const data = { ...item.fields, participantIds: input.participantIds, groupId };
        const row = item.id
          ? await tx.calendarEvent.update({ where: { id: item.id }, data })
          : await tx.calendarEvent.create({
              data: { ...data, householdId, color: known[0]?.color ?? null, createdById: userId },
            });
        await this.reminders.replace(tx, householdId, userId, { eventId: row.id }, item.reminders);
        saved.push(row);
      }
      if (removed.length) {
        const ids = removed.map((row) => row.id);
        // Aufgaben der Checkliste bleiben beim Eintrag, auch wenn ihr Termin wegfällt
        await tx.todo.updateMany({
          where: { householdId, eventId: { in: ids } },
          data: { eventId: saved[0]!.id },
        });
        await tx.calendarEvent.deleteMany({ where: { householdId, id: { in: ids } } });
      }
      return saved;
    });
    return rows.map(toEventDto);
  }

  /** Den ganzen Eintrag mit allen Terminen löschen */
  async removeEntry(householdId: string, id: string): Promise<void> {
    for (const row of await this.entryRows(householdId, id)) {
      await this.remove(householdId, row.id);
    }
  }
}
