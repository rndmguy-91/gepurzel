import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  type OnModuleInit,
} from '@nestjs/common';
import {
  reminderCreateSchema,
  reminderFire,
  reminderUpdateSchema,
  shiftDay,
  zonedDay,
  zonedDateTime,
  zonedMinute,
  type ReminderAnchor,
  type ReminderAnchorTime,
  type ReminderCreate,
  type ReminderDto,
  type ReminderInput,
  type ReminderUpdate,
  type TodoColor,
} from '@gepurzel/shared';
import { assertHouseholdMembers } from '../common/household-members';
import { InjectConfig } from '../config/config.module';
import type { Env } from '../config/env';
import type { CalendarEvent, Prisma, Reminder, Todo, TodoSlot } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';

/** Prisma-Client oder laufende Transaktion */
export type Db = Prisma.TransactionClient | PrismaService;

type ReminderRow = Reminder & {
  event: CalendarEvent | null;
  todo: Todo | null;
  slot: TodoSlot | null;
};

const withAnchor = { event: true, todo: true, slot: true } satisfies Prisma.ReminderInclude;

const dayToDb = (day: string) => new Date(`${day}T00:00:00Z`);
const dayFromDb = (date: Date) => date.toISOString().slice(0, 10);

/** Bestätigte Erinnerungen bleiben so lange in der Liste sichtbar (danach nur Kommendes) */
const LIST_DAYS_AHEAD = 400;

type Owner = { eventId: string } | { todoId: string; slotIds: string[] };

@Injectable()
export class RemindersService implements OnModuleInit {
  private readonly logger = new Logger(RemindersService.name);

  constructor(
    private readonly prisma: PrismaService,
    @InjectConfig() private readonly config: Env,
  ) {}

  private get timeZone() {
    return this.config.APP_TIMEZONE;
  }

  /**
   * Beim Start alle Zeitpunkte neu berechnen: sicher bei geänderter Zeitzone und für
   * Erinnerungen, die eine Migration mit Näherungswerten angelegt hat.
   */
  async onModuleInit(): Promise<void> {
    try {
      const count = await this.recompute(this.prisma, {});
      if (count) this.logger.log(`${count} Erinnerungen neu berechnet`);
    } catch (error) {
      this.logger.warn(`Erinnerungen nicht neu berechnet: ${(error as Error).message}`);
    }
  }

  // ---------- Bezug und Zeitpunkt ----------

  /** Bezugszeitpunkt einer Erinnerung, null = keiner (dann gilt nur eine feste) */
  private anchorTime(row: ReminderRow): ReminderAnchorTime | null {
    if (row.event) {
      return {
        day: zonedDay(row.event.startsAt, this.timeZone),
        startMinute: row.event.allDay ? null : zonedMinute(row.event.startsAt, this.timeZone),
      };
    }
    if (row.slot)
      return { day: dayFromDb(row.slot.plannedDate), startMinute: row.slot.startMinute };
    if (row.todo?.dueDate) return { day: dayFromDb(row.todo.dueDate), startMinute: null };
    return null;
  }

  private anchor(row: ReminderRow): ReminderAnchor {
    if (row.event) {
      return {
        type: 'event',
        id: row.event.id,
        title: row.event.title,
        color: row.event.color as TodoColor | null,
        start: row.event.startsAt.toISOString(),
        end: row.event.endsAt.toISOString(),
        allDay: row.event.allDay,
        done: false,
      };
    }
    if (row.todo) {
      const time = this.anchorTime(row);
      let start: string | null = null;
      let end: string | null = null;
      if (time) {
        const begin = zonedDateTime(time.day, time.startMinute ?? 0, this.timeZone);
        start = begin.toISOString();
        end =
          time.startMinute === null
            ? zonedDateTime(shiftDay(time.day, 1), 0, this.timeZone).toISOString()
            : new Date(begin.getTime() + (row.slot?.durationMinutes ?? 0) * 60_000).toISOString();
      }
      return {
        type: 'task',
        id: row.todo.id,
        title: row.todo.title,
        color: row.todo.color as TodoColor | null,
        start,
        end,
        allDay: time?.startMinute === null,
        done: row.todo.doneAt !== null,
      };
    }
    return {
      type: 'none',
      id: null,
      title: row.text ?? '',
      color: null,
      start: null,
      end: null,
      allDay: row.fireMinute === null,
      done: false,
    };
  }

  toDto(row: ReminderRow): ReminderDto {
    return {
      id: row.id,
      kind: row.kind,
      offsetMinutes: row.offsetMinutes,
      offsetDays: row.offsetDays,
      date: row.date ? dayFromDb(row.date) : null,
      atMinute: row.atMinute,
      text: row.text,
      color: row.color as TodoColor | null,
      eventId: row.eventId,
      todoId: row.todoId,
      slotId: row.slotId,
      personIds: row.personIds,
      fireDate: dayFromDb(row.fireDate),
      fireMinute: row.fireMinute,
      fireAt: row.fireAt.toISOString(),
      acknowledgedAt: row.acknowledgedAt?.toISOString() ?? null,
      acknowledgedById: row.acknowledgedById,
      source: row.source,
      anchor: this.anchor(row),
    };
  }

  /**
   * Zeitpunkte neu berechnen, z. B. nachdem ein Termin verschoben wurde. Relative Erinnerungen
   * ohne Bezug (etwa: Fälligkeit entfernt) werden gelöscht. Liefert die Zahl der geprüften.
   */
  async recompute(db: Db, where: Prisma.ReminderWhereInput): Promise<number> {
    const rows = await db.reminder.findMany({ where, include: withAnchor });
    for (const row of rows) {
      const fire = reminderFire(
        { ...row, date: row.date ? dayFromDb(row.date) : null },
        this.anchorTime(row),
        this.timeZone,
      );
      if (!fire) {
        await db.reminder.delete({ where: { id: row.id } });
        continue;
      }
      const fireDate = dayToDb(fire.fireDate);
      if (
        row.fireDate.getTime() === fireDate.getTime() &&
        row.fireMinute === fire.fireMinute &&
        row.fireAt.getTime() === fire.fireAt.getTime()
      ) {
        continue;
      }
      // Neuer Zeitpunkt = neue Erinnerung: „zur Kenntnis genommen“ gilt nicht mehr
      await db.reminder.update({
        where: { id: row.id },
        data: {
          fireDate,
          fireMinute: fire.fireMinute,
          fireAt: fire.fireAt,
          acknowledgedAt: null,
          acknowledgedById: null,
          notifiedAt: null,
        },
      });
    }
    return rows.length;
  }

  /**
   * Erinnerungen eines Termins bzw. einer Aufgabe durch die Liste ersetzen. Bestehende (mit
   * `id`) behalten „zur Kenntnis genommen“, solange ihr Zeitpunkt gleich bleibt; nicht mehr
   * genannte werden entfernt.
   * Bei Aufgaben verweist `slotIndex` auf `owner.slotIds` (null = Fälligkeit bzw. fest).
   */
  async replace(
    db: Db,
    householdId: string,
    userId: string | null,
    owner: Owner,
    inputs: ReminderInput[],
    source: 'MANUAL' | 'AI' | 'EXTERNAL' = 'MANUAL',
  ): Promise<void> {
    const ownerWhere = 'eventId' in owner ? { eventId: owner.eventId } : { todoId: owner.todoId };
    const existing = await db.reminder.findMany({ where: { householdId, ...ownerWhere } });
    const keep = new Set(inputs.flatMap((r) => (r.id ? [r.id] : [])));
    await db.reminder.deleteMany({
      where: { householdId, ...ownerWhere, id: { notIn: [...keep] } },
    });

    for (const input of inputs) {
      let slotId: string | null = null;
      if ('todoId' in owner && input.slotIndex != null) {
        slotId = owner.slotIds[input.slotIndex] ?? null;
        if (!slotId) throw new BadRequestException('Die Erinnerung gehört zu keinem Termin');
      }
      const rule = {
        kind: input.kind,
        offsetMinutes: input.kind === 'RELATIVE' ? (input.offsetMinutes ?? null) : null,
        offsetDays: input.kind === 'RELATIVE' ? (input.offsetDays ?? null) : null,
        date: input.kind === 'ABSOLUTE' && input.date ? dayToDb(input.date) : null,
        atMinute: input.atMinute ?? null,
        text: input.text || null,
        color: input.color ?? null,
        slotId,
      };
      const current = input.id ? existing.find((r) => r.id === input.id) : undefined;
      if (current) {
        await db.reminder.update({ where: { id: current.id }, data: rule });
      } else {
        // Vorläufiger Zeitpunkt, die genaue Berechnung folgt gleich in recompute
        await db.reminder.create({
          data: {
            ...rule,
            householdId,
            ...ownerWhere,
            source,
            createdById: userId,
            fireDate: dayToDb(input.date ?? '1970-01-01'),
            fireAt: new Date(0),
          },
        });
      }
    }
    await this.recompute(db, { householdId, ...ownerWhere });
  }

  // ---------- Bereich „Erinnerungen“ ----------

  /**
   * Erinnerungen des Haushalts: alle noch nicht bestätigten (auch verpasste) und alle ab heute.
   * Mit `eventId`/`todoId` nur die eines Termins bzw. einer Aufgabe (alle, für den Dialog).
   */
  async list(
    householdId: string,
    filter: { eventId?: string; todoId?: string } = {},
  ): Promise<ReminderDto[]> {
    const today = zonedDay(new Date(), this.timeZone);
    const where: Prisma.ReminderWhereInput =
      filter.eventId || filter.todoId
        ? { householdId, eventId: filter.eventId, todoId: filter.todoId }
        : {
            householdId,
            fireDate: { lte: dayToDb(shiftDay(today, LIST_DAYS_AHEAD)) },
            OR: [{ acknowledgedAt: null }, { fireDate: { gte: dayToDb(today) } }],
          };
    const rows = await this.prisma.reminder.findMany({
      where,
      include: withAnchor,
      orderBy: { fireAt: 'asc' },
      take: 1000,
    });
    return rows.map((r) => this.toDto(r));
  }

  async byIds(householdId: string, ids: string[]): Promise<ReminderDto[]> {
    if (ids.length === 0) return [];
    const rows = await this.prisma.reminder.findMany({
      where: { householdId, id: { in: ids } },
      include: withAnchor,
    });
    return rows.map((r) => this.toDto(r));
  }

  private async find(householdId: string, id: string): Promise<ReminderRow> {
    const row = await this.prisma.reminder.findFirst({
      where: { id, householdId },
      include: withAnchor,
    });
    if (!row) throw new NotFoundException('Erinnerung nicht gefunden');
    return row;
  }

  /** Eigenständige Erinnerung oder eine weitere an einem Termin bzw. einer Aufgabe */
  async create(
    householdId: string,
    userId: string,
    raw: ReminderCreate,
    source: 'MANUAL' | 'AI' | 'EXTERNAL' = 'MANUAL',
  ): Promise<ReminderDto> {
    const input = reminderCreateSchema.parse(raw);
    if (input.eventId) {
      const ok = await this.prisma.calendarEvent.count({
        where: { id: input.eventId, householdId },
      });
      if (!ok) throw new NotFoundException('Termin nicht gefunden');
    }
    if (input.todoId) {
      const ok = await this.prisma.todo.count({ where: { id: input.todoId, householdId } });
      if (!ok) throw new NotFoundException('Aufgabe nicht gefunden');
    }
    await assertHouseholdMembers(this.prisma, householdId, input.personIds ?? []);
    const fire = input.kind === 'ABSOLUTE' ? reminderFire(input, null, this.timeZone) : null;
    const row = await this.prisma.reminder.create({
      data: {
        householdId,
        eventId: input.eventId ?? null,
        todoId: input.todoId ?? null,
        kind: input.kind,
        offsetMinutes: input.kind === 'RELATIVE' ? (input.offsetMinutes ?? null) : null,
        offsetDays: input.kind === 'RELATIVE' ? (input.offsetDays ?? null) : null,
        date: input.kind === 'ABSOLUTE' && input.date ? dayToDb(input.date) : null,
        atMinute: input.atMinute ?? null,
        text: input.text || null,
        color: input.color ?? null,
        personIds: [...new Set(input.personIds ?? [])],
        source,
        createdById: userId,
        fireDate: dayToDb(fire?.fireDate ?? '1970-01-01'),
        fireMinute: fire?.fireMinute ?? null,
        fireAt: fire?.fireAt ?? new Date(0),
      },
    });
    await this.recompute(this.prisma, { id: row.id });
    const saved = await this.prisma.reminder.findFirst({
      where: { id: row.id },
      include: withAnchor,
    });
    if (!saved) throw new BadRequestException('Die Erinnerung braucht einen Termin mit Datum');
    return this.toDto(saved);
  }

  async update(householdId: string, id: string, raw: ReminderUpdate): Promise<ReminderDto> {
    const input = reminderUpdateSchema.parse(raw);
    const row = await this.find(householdId, id);
    if (!row.eventId && !row.todoId && (input.kind !== 'ABSOLUTE' || !input.text)) {
      throw new BadRequestException('Eine eigenständige Erinnerung braucht Text und Datum');
    }
    if (input.personIds) {
      await assertHouseholdMembers(this.prisma, householdId, input.personIds);
    }
    await this.prisma.reminder.update({
      where: { id },
      data: {
        personIds: input.personIds ? [...new Set(input.personIds)] : undefined,
        kind: input.kind,
        offsetMinutes: input.kind === 'RELATIVE' ? (input.offsetMinutes ?? null) : null,
        offsetDays: input.kind === 'RELATIVE' ? (input.offsetDays ?? null) : null,
        date: input.kind === 'ABSOLUTE' && input.date ? dayToDb(input.date) : null,
        atMinute: input.atMinute ?? null,
        text: input.text || null,
        color: input.color ?? null,
      },
    });
    await this.recompute(this.prisma, { id });
    const saved = await this.prisma.reminder.findFirst({ where: { id }, include: withAnchor });
    if (!saved) throw new BadRequestException('Die Erinnerung braucht einen Termin mit Datum');
    return this.toDto(saved);
  }

  /** Zur Kenntnis nehmen (oder zurücknehmen). Termin und Aufgabe bleiben, wie sie sind. */
  async acknowledge(
    householdId: string,
    userId: string,
    id: string,
    acknowledged: boolean,
  ): Promise<ReminderDto> {
    const row = await this.find(householdId, id);
    const updated = await this.prisma.reminder.update({
      where: { id: row.id },
      include: withAnchor,
      data: acknowledged
        ? {
            acknowledgedAt: row.acknowledgedAt ?? new Date(),
            acknowledgedById: row.acknowledgedById ?? userId,
          }
        : { acknowledgedAt: null, acknowledgedById: null },
    });
    return this.toDto(updated);
  }

  async remove(householdId: string, id: string): Promise<void> {
    const { count } = await this.prisma.reminder.deleteMany({ where: { id, householdId } });
    if (!count) throw new NotFoundException('Erinnerung nicht gefunden');
  }
}
