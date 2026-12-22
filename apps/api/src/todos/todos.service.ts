import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import {
  normalizeSlots,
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
  plannedDate: dayFromDb(slot.plannedDate)!,
  startMinute: slot.startMinute,
  durationMinutes: slot.durationMinutes,
});

const slotsToDb = (slots: TaskSlot[]) =>
  slots.map((s) => ({
    plannedDate: dayToDb(s.plannedDate)!,
    startMinute: s.startMinute,
    durationMinutes: s.durationMinutes,
  }));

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
  constructor(private readonly prisma: PrismaService) {}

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
    const rows = await this.prisma.todo.findMany({
      where: { householdId, eventId },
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

  async create(householdId: string, userId: string, raw: TodoInput): Promise<TodoDto> {
    const input = todoInputSchema.parse(raw);
    await this.checkReferences(householdId, input);
    const slots = normalizeSlots(input.slots);
    if (!slots.ok) throw new BadRequestException(slots.error);
    const row = await this.prisma.todo.create({
      include: withSlots,
      data: {
        householdId,
        createdById: userId,
        title: input.title,
        notes: input.notes ?? null,
        slots: { create: slotsToDb(slots.value) },
        dueDate: dayToDb(input.dueDate) ?? null,
        assigneeIds: [...new Set(input.assigneeIds)],
        kind: input.kind,
        color: input.color ?? null,
        eventId: input.eventId ?? null,
        projectId: input.projectId ?? null,
      },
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

    const slots = input.slots === undefined ? undefined : normalizeSlots(input.slots);
    if (slots && !slots.ok) throw new BadRequestException(slots.error);

    const row = await this.prisma.todo.update({
      where: { id },
      include: withSlots,
      data: {
        title: input.title,
        notes: input.notes,
        // Termine als Ganzes ersetzen: alte löschen, neue anlegen (eine Transaktion)
        ...(slots?.ok ? { slots: { deleteMany: {}, create: slotsToDb(slots.value) } } : {}),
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
