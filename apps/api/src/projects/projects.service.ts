import { Injectable, NotFoundException } from '@nestjs/common';
import {
  projectInputSchema,
  projectUpdateSchema,
  type ProjectColor,
  type ProjectDto,
  type ProjectInput,
  type ProjectUpdate,
} from '@gepurzel/shared';
import { assertHouseholdMembers } from '../common/household-members';
import type { Project } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';

const dayToDb = (day: string | null | undefined) =>
  day === undefined ? undefined : day === null ? null : new Date(`${day}T00:00:00Z`);

function toProjectDto(row: Project, counts: { total: number; done: number }): ProjectDto {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    color: row.color as ProjectColor | null,
    memberIds: row.memberIds,
    targetDate: row.targetDate ? row.targetDate.toISOString().slice(0, 10) : null,
    archived: row.archivedAt !== null,
    taskCount: counts.total,
    doneCount: counts.done,
    createdAt: row.createdAt.toISOString(),
  };
}

/**
 * Projekte bündeln Aufgaben. Die Aufgaben bleiben normale Aufgaben (Tabelle `todos`,
 * Spalte `projectId`); der Fortschritt wird bei jeder Abfrage aus ihnen gezählt.
 */
@Injectable()
export class ProjectsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Fortschritt je Projekt: alle Aufgaben und davon erledigte */
  private async counts(householdId: string, projectIds: string[]) {
    const [total, done] = await Promise.all([
      this.prisma.todo.groupBy({
        by: ['projectId'],
        where: { householdId, projectId: { in: projectIds } },
        _count: true,
      }),
      this.prisma.todo.groupBy({
        by: ['projectId'],
        where: { householdId, projectId: { in: projectIds }, doneAt: { not: null } },
        _count: true,
      }),
    ]);
    const of = (rows: typeof total, id: string) =>
      rows.find((r) => r.projectId === id)?._count ?? 0;
    return (id: string) => ({ total: of(total, id), done: of(done, id) });
  }

  async list(householdId: string): Promise<ProjectDto[]> {
    const rows = await this.prisma.project.findMany({
      where: { householdId },
      orderBy: [{ archivedAt: { sort: 'asc', nulls: 'first' } }, { createdAt: 'asc' }],
    });
    const countOf = await this.counts(
      householdId,
      rows.map((r) => r.id),
    );
    return rows.map((row) => toProjectDto(row, countOf(row.id)));
  }

  async get(householdId: string, id: string): Promise<ProjectDto> {
    const row = await this.prisma.project.findFirst({ where: { id, householdId } });
    if (!row) throw new NotFoundException('Projekt nicht gefunden');
    return toProjectDto(row, (await this.counts(householdId, [id]))(id));
  }

  async create(householdId: string, raw: ProjectInput): Promise<ProjectDto> {
    const input = projectInputSchema.parse(raw);
    await assertHouseholdMembers(this.prisma, householdId, input.memberIds);
    const row = await this.prisma.project.create({
      data: {
        householdId,
        name: input.name,
        description: input.description ?? null,
        color: input.color ?? null,
        memberIds: [...new Set(input.memberIds)],
        targetDate: dayToDb(input.targetDate) ?? null,
      },
    });
    return toProjectDto(row, { total: 0, done: 0 });
  }

  async update(householdId: string, id: string, raw: ProjectUpdate): Promise<ProjectDto> {
    const input = projectUpdateSchema.parse(raw);
    const existing = await this.prisma.project.findFirst({ where: { id, householdId } });
    if (!existing) throw new NotFoundException('Projekt nicht gefunden');
    if (input.memberIds) await assertHouseholdMembers(this.prisma, householdId, input.memberIds);
    await this.prisma.project.update({
      where: { id },
      data: {
        name: input.name,
        description: input.description,
        color: input.color,
        memberIds: input.memberIds ? [...new Set(input.memberIds)] : undefined,
        targetDate: dayToDb(input.targetDate),
        archivedAt:
          input.archived === undefined
            ? undefined
            : input.archived
              ? (existing.archivedAt ?? new Date())
              : null,
      },
    });
    return this.get(householdId, id);
  }

  /** Löscht das Projekt; seine Aufgaben bleiben als Aufgaben ohne Projekt erhalten */
  async remove(householdId: string, id: string): Promise<void> {
    const { count } = await this.prisma.project.deleteMany({ where: { id, householdId } });
    if (!count) throw new NotFoundException('Projekt nicht gefunden');
  }
}
