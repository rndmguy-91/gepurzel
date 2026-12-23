import { randomUUID } from 'node:crypto';
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import {
  normalizeSlots,
  slotKey,
  todoInputSchema,
  todoUpdateSchema,
  type TaskSlot,
  type TodoColor,
  type TodoDto,
  type TodoInput,
  type TodoSuggestion,
  type TodoUpdate,
} from '@gepurzel/shared';
import { assertHouseholdMembers } from '../common/household-members';
import type { Prisma, Todo, TodoSlot } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { RemindersService, type Db } from '../reminders/reminders.service';

const DONE_VISIBLE_DAYS = 14;

/** Reiner Kalendertag ↔ Datenbank (DATE): immer als UTC-Mitternacht, nie umgerechnet */
const dayToDb = (day: string | null | undefined) =>
  day === undefined ? undefined : day === null ? null : new Date(`${day}T00:00:00Z`);
const dayFromDb = (date: Date | null) => (date ? date.toISOString().slice(0, 10) : null);

/** Termine immer mitladen, sortiert nach Tag und Uhrzeit */
const withSlots = {
  slots: {
    orderBy: [{ plannedDate: 'asc' }, { startMinute: { sort: 'asc', nulls: 'first' } }],
  },
} satisfies Prisma.TodoInclude;

const slotToDto = (slot: TodoSlot): TaskSlot => ({
  id: slot.id,
  plannedDate: dayFromDb(slot.plannedDate)!,
  startMinute: slot.startMinute,
  durationMinutes: slot.durationMinutes,
  location: slot.location,
});

const slotFields = (s: TaskSlot) => ({
  plannedDate: dayToDb(s.plannedDate)!,
  startMinute: s.startMinute,
  durationMinutes: s.durationMinutes,
  // undefined: beim Ändern bleibt der Ort
  location: s.location,
});

/**
 * Termine vorbereiten: Jeder bekommt eine Kennung (neue eine frisch erzeugte), damit
 * Erinnerungen per `slotIndex` (Position in der Eingabe) auf ihn zeigen können, auch wenn
 * normalizeSlots sortiert oder doppelte zusammenfasst.
 */
function prepareSlots(
  raw: ReadonlyArray<{
    id?: string;
    plannedDate: string;
    startMinute?: number | null;
    durationMinutes?: number | null;
    location?: string | null;
  }>,
  known: Set<string>,
) {
  const withIds = raw.map((s) => ({ ...s, id: s.id && known.has(s.id) ? s.id : randomUUID() }));
  const normalized = normalizeSlots(withIds);
  if (!normalized.ok) throw new BadRequestException(normalized.error);
  const kept = new Map(normalized.value.map((s) => [slotKey(s), s.id!]));
  // Position in der Eingabe → Kennung des (ggf. zusammengefassten) Termins
  const slotIds = withIds.map((s) => {
    const one = normalizeSlots([s]);
    return one.ok && one.value[0] ? (kept.get(slotKey(one.value[0])) ?? s.id) : s.id;
  });
  return { slots: normalized.value, slotIds };
}

/** Sortierung nach dem frühesten Termin: Aufgaben ohne Termin zuletzt */
const byFirstSlot = (a: TodoDto, b: TodoDto) =>
  (a.slots[0]?.plannedDate ?? '9999').localeCompare(b.slots[0]?.plannedDate ?? '9999') ||
  (a.slots[0]?.startMinute ?? -1) - (b.slots[0]?.startMinute ?? -1);

export function toTodoDto(row: Todo & { slots: TodoSlot[] }): TodoDto {
  return {
    id: row.id,
    title: row.title,
    notes: row.notes,
    slots: row.slots.map(slotToDto),
    dueDate: dayFromDb(row.dueDate),
    assigneeIds: row.assigneeIds,
    kind: row.kind,
    color: row.color as TodoColor | null,
    source: row.source,
    eventId: row.eventId,
    projectId: row.projectId,
    done: row.doneAt !== null,
    doneAt: row.doneAt?.toISOString() ?? null,
    doneById: row.doneById,
    createdById: row.createdById,
    createdAt: row.createdAt.toISOString(),
  };
}

@Injectable()
export class TodosService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly reminders: RemindersService,
  ) {}

  /** Termine einer Aufgabe auf die Liste bringen; bestehende (gleiche Kennung) bleiben erhalten */
  private async syncSlots(db: Db, todoId: string, slots: TaskSlot[]): Promise<void> {
    const ids = slots.map((s) => s.id!);
    await db.todoSlot.deleteMany({ where: { todoId, id: { notIn: ids } } });
    for (const slot of slots) {
      await db.todoSlot.upsert({
        where: { id: slot.id! },
        create: { id: slot.id!, todoId, ...slotFields(slot) },
        update: slotFields(slot),
      });
    }
  }

  /** Offene Aufgaben und die in den letzten zwei Wochen erledigten. */
  async list(householdId: string): Promise<TodoDto[]> {
    const doneSince = new Date(Date.now() - DONE_VISIBLE_DAYS * 86_400_000);
    const rows = await this.prisma.todo.findMany({
      where: { householdId, OR: [{ doneAt: null }, { doneAt: { gte: doneSince } }] },
      include: withSlots,
      orderBy: { createdAt: 'asc' },
      take: 1000,
    });
    return rows.map(toTodoDto).sort(byFirstSlot);
  }

  async byIds(householdId: string, ids: string[]): Promise<TodoDto[]> {
    if (ids.length === 0) return [];
    const rows = await this.prisma.todo.findMany({
      where: { householdId, id: { in: ids } },
      include: withSlots,
    });
    return rows.map(toTodoDto);
  }

  /** Eingeplante Aufgaben zwischen zwei Tagen (einschließlich), erledigte eingeschlossen: Kalender */
  async scheduled(householdId: string, from: string, to: string): Promise<TodoDto[]> {
    if (from > to) throw new BadRequestException('Der Zeitraum ist ungültig');
    const rows = await this.prisma.todo.findMany({
      where: {
        householdId,
        slots: { some: { plannedDate: { gte: dayToDb(from)!, lte: dayToDb(to)! } } },
      },
      include: withSlots,
      orderBy: { createdAt: 'asc' },
      take: 2000,
    });
    return rows.map(toTodoDto).sort(byFirstSlot);
  }

  /** Alle Aufgaben eines Termins (Checkliste im Termin), auch ältere erledigte */
  async forEvent(householdId: string, eventId: string): Promise<TodoDto[]> {
    // Bei einem Eintrag mit mehreren Terminen gilt die Checkliste für alle zusammen
    const event = await this.prisma.calendarEvent.findFirst({
      where: { id: eventId, householdId },
      select: { groupId: true },
    });
    const rows = await this.prisma.todo.findMany({
      where: {
        householdId,
        ...(event?.groupId ? { event: { groupId: event.groupId } } : { eventId }),
      },
      include: withSlots,
      orderBy: { createdAt: 'asc' },
    });
    return rows.map(toTodoDto);
  }

  /** Alle Aufgaben eines Projekts, auch ältere erledigte */
  async forProject(householdId: string, projectId: string): Promise<TodoDto[]> {
    const rows = await this.prisma.todo.findMany({
      where: { householdId, projectId },
      include: withSlots,
      orderBy: [{ doneAt: { sort: 'asc', nulls: 'first' } }, { createdAt: 'asc' }],
    });
    return rows.map(toTodoDto).sort((a, b) => Number(a.done) - Number(b.done) || byFirstSlot(a, b));
  }

  private async checkReferences(
    householdId: string,
    input: { assigneeIds?: string[]; eventId?: string | null; projectId?: string | null },
  ) {
    if (input.assigneeIds?.length) {
      await assertHouseholdMembers(this.prisma, householdId, input.assigneeIds);
    }
    if (input.eventId) {
      const event = await this.prisma.calendarEvent.count({
        where: { id: input.eventId, householdId },
      });
      if (!event) throw new NotFoundException('Termin nicht gefunden');
    }
    if (input.projectId) {
      const project = await this.prisma.project.count({
        where: { id: input.projectId, householdId },
      });
      if (!project) throw new NotFoundException('Projekt nicht gefunden');
    }
  }

  async create(
    householdId: string,
    userId: string,
    raw: TodoInput,
    /** Herkunft: von Hand, von der KI oder aus einem Import */
    source: 'MANUAL' | 'AI' | 'EXTERNAL' = 'MANUAL',
  ): Promise<TodoDto> {
    const input = todoInputSchema.parse(raw);
    await this.checkReferences(householdId, input);
    const { slots, slotIds } = prepareSlots(input.slots, new Set());
    const row = await this.prisma.$transaction(async (tx) => {
      const created = await tx.todo.create({
        data: {
          householdId,
          createdById: userId,
          title: input.title,
          notes: input.notes ?? null,
          slots: { create: slots.map((s) => ({ id: s.id!, ...slotFields(s) })) },
          dueDate: dayToDb(input.dueDate) ?? null,
          assigneeIds: [...new Set(input.assigneeIds)],
          kind: input.kind,
          color: input.color ?? null,
          eventId: input.eventId ?? null,
          projectId: input.projectId ?? null,
          source,
        },
      });
      if (input.reminders?.length) {
        await this.reminders.replace(
          tx,
          householdId,
          userId,
          { todoId: created.id, slotIds },
          input.reminders,
          source,
        );
      }
      return tx.todo.findUniqueOrThrow({ where: { id: created.id }, include: withSlots });
    });
    return toTodoDto(row);
  }

  /**
   * Teiländerung. `slots` ersetzt alle Termine (leer = nicht mehr eingeplant).
   * Die Fälligkeit bleibt davon unberührt.
   */
  async update(householdId: string, userId: string, id: string, raw: TodoUpdate): Promise<TodoDto> {
    const input = todoUpdateSchema.parse(raw);
    const existing = await this.prisma.todo.findFirst({ where: { id, householdId } });
    if (!existing) throw new NotFoundException('Aufgabe nicht gefunden');
    await this.checkReferences(householdId, input);

    const knownSlots = await this.prisma.todoSlot.findMany({
      where: { todoId: id },
      select: { id: true },
    });
    const prepared =
      input.slots === undefined
        ? undefined
        : prepareSlots(input.slots, new Set(knownSlots.map((s) => s.id)));

    const row = await this.prisma.$transaction(async (tx) => {
      // Termine auf die neue Liste bringen; gleiche Kennung = derselbe Termin (Erinnerungen bleiben)
      if (prepared) await this.syncSlots(tx, id, prepared.slots);
      await tx.todo.update({
        where: { id },
        data: {
          title: input.title,
          notes: input.notes,
          dueDate: dayToDb(input.dueDate),
          assigneeIds: input.assigneeIds ? [...new Set(input.assigneeIds)] : undefined,
          kind: input.kind,
          color: input.color,
          eventId: input.eventId,
          projectId: input.projectId,
          // Erledigt gilt für alle Zuständigen gemeinsam; gespeichert wird, wer wann abgehakt hat
          ...(input.done === undefined
            ? {}
            : input.done
              ? existing.doneAt
                ? {}
                : { doneAt: new Date(), doneById: userId }
              : { doneAt: null, doneById: null }),
        },
      });
      if (input.reminders) {
        const slotIds =
          prepared?.slotIds ??
          (
            await tx.todoSlot.findMany({
              where: { todoId: id },
              orderBy: [{ plannedDate: 'asc' }, { startMinute: { sort: 'asc', nulls: 'first' } }],
            })
          ).map((s) => s.id);
        await this.reminders.replace(
          tx,
          householdId,
          userId,
          { todoId: id, slotIds },
          input.reminders,
        );
      } else {
        // Erinnerungen wandern mit geänderten Terminen bzw. der Fälligkeit mit
        await this.reminders.recompute(tx, { todoId: id });
      }
      return tx.todo.findUniqueOrThrow({ where: { id }, include: withSlots });
    });
    return toTodoDto(row);
  }

  async remove(householdId: string, id: string): Promise<void> {
    const { count } = await this.prisma.todo.deleteMany({ where: { id, householdId } });
    if (!count) throw new NotFoundException('Aufgabe nicht gefunden');
  }

  /**
   * Vorschläge für einen Tag: offene Aufgaben ohne Planung und ohne Fälligkeit, die älteste
   * zuerst. Später liefert hier die KI passende Vorschläge (Phase 6).
   */
  async suggestions(householdId: string, day: string, limit = 3): Promise<TodoSuggestion[]> {
    const dayStart = new Date(`${day}T00:00:00Z`).getTime();
    const rows = await this.prisma.todo.findMany({
      where: { householdId, doneAt: null, slots: { none: {} }, dueDate: null, kind: 'TASK' },
      include: withSlots,
      orderBy: { createdAt: 'asc' },
      take: limit,
    });
    return rows.map((row) => {
      const waitingDays = Math.floor((dayStart - row.createdAt.getTime()) / 86_400_000);
      return {
        todo: toTodoDto(row),
        reason:
          waitingDays >= 2 ? `Wartet seit ${waitingDays} Tagen` : 'Noch offen, ohne festen Tag',
      };
    });
  }
}
