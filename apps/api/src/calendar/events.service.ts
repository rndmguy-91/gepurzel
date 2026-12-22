import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import {
  calendarEventInputSchema,
  type CalendarEventDto,
  type CalendarEventInput,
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
}
