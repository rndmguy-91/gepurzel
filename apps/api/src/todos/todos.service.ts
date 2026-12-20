import { Injectable, NotFoundException } from '@nestjs/common';
import {
  todoInputSchema,
  todoUpdateSchema,
  type TodoColor,
  type TodoDto,
  type TodoInput,
  type TodoSuggestion,
  type TodoUpdate,
} from '@gepurzel/shared';
import { assertHouseholdMembers } from '../common/household-members';
import { PrismaService } from '../prisma/prisma.service';

type TodoRow = {
  id: string;
  title: string;
  notes: string | null;
  dueDate: Date | null;
  assigneeId: string | null;
  kind: 'TASK' | 'REMINDER';
  color: string | null;
  source: 'MANUAL' | 'AI' | 'EXTERNAL';
  eventId: string | null;
  doneAt: Date | null;
  createdAt: Date;
};

const DONE_VISIBLE_DAYS = 14;

export function toTodoDto(row: TodoRow): TodoDto {
  return {
    id: row.id,
    title: row.title,
    notes: row.notes,
    dueDate: row.dueDate ? row.dueDate.toISOString().slice(0, 10) : null,
    assigneeId: row.assigneeId,
    kind: row.kind,
    color: row.color as TodoColor | null,
    source: row.source,
    eventId: row.eventId,
    done: row.doneAt !== null,
    doneAt: row.doneAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
  };
}

const toDate = (day: string | null | undefined) =>
  day === undefined ? undefined : day === null ? null : new Date(`${day}T00:00:00Z`);

@Injectable()
export class TodosService {
  constructor(private readonly prisma: PrismaService) {}

  /** Offene To-dos und die in den letzten zwei Wochen erledigten. */
  async list(householdId: string): Promise<TodoDto[]> {
    const doneSince = new Date(Date.now() - DONE_VISIBLE_DAYS * 86_400_000);
    const rows = await this.prisma.todo.findMany({
      where: { householdId, OR: [{ doneAt: null }, { doneAt: { gte: doneSince } }] },
      orderBy: [{ dueDate: { sort: 'asc', nulls: 'last' } }, { createdAt: 'asc' }],
      take: 1000,
    });
    return rows.map(toTodoDto);
  }

  private async checkReferences(
    householdId: string,
    input: { assigneeId?: string | null; eventId?: string | null },
  ) {
    if (input.assigneeId)
      await assertHouseholdMembers(this.prisma, householdId, [input.assigneeId]);
    if (input.eventId) {
      const event = await this.prisma.calendarEvent.count({
        where: { id: input.eventId, householdId },
      });
      if (!event) throw new NotFoundException('Termin nicht gefunden');
    }
  }

  async create(householdId: string, userId: string, raw: TodoInput): Promise<TodoDto> {
    const input = todoInputSchema.parse(raw);
    await this.checkReferences(householdId, input);
    const row = await this.prisma.todo.create({
      data: {
        householdId,
        createdById: userId,
        title: input.title,
        notes: input.notes ?? null,
        dueDate: toDate(input.dueDate) ?? null,
        assigneeId: input.assigneeId ?? null,
        kind: input.kind,
        color: input.color ?? null,
        eventId: input.eventId ?? null,
      },
    });
    return toTodoDto(row);
  }

  async update(householdId: string, id: string, raw: TodoUpdate): Promise<TodoDto> {
    const input = todoUpdateSchema.parse(raw);
    const existing = await this.prisma.todo.findFirst({ where: { id, householdId } });
    if (!existing) throw new NotFoundException('To-do nicht gefunden');
    await this.checkReferences(householdId, input);
    const row = await this.prisma.todo.update({
      where: { id },
      data: {
        title: input.title,
        notes: input.notes,
        dueDate: toDate(input.dueDate),
        assigneeId: input.assigneeId,
        kind: input.kind,
        color: input.color,
        eventId: input.eventId,
        ...(input.done === undefined
          ? {}
          : { doneAt: input.done ? (existing.doneAt ?? new Date()) : null }),
      },
    });
    return toTodoDto(row);
  }

  async remove(householdId: string, id: string): Promise<void> {
    const { count } = await this.prisma.todo.deleteMany({ where: { id, householdId } });
    if (!count) throw new NotFoundException('To-do nicht gefunden');
  }

  /**
   * Vorschläge für einen Tag, wenn dort wenig ansteht: offene Aufgaben ohne festen Tag,
   * die älteste zuerst. Überfälliges zeigt Home ohnehin unter „Heute“.
   * Später liefert hier die KI passende Vorschläge (Phase 6).
   */
  async suggestions(householdId: string, day: string, limit = 3): Promise<TodoSuggestion[]> {
    const dayStart = new Date(`${day}T00:00:00Z`).getTime();
    const rows = await this.prisma.todo.findMany({
      where: { householdId, doneAt: null, dueDate: null, kind: 'TASK' },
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
