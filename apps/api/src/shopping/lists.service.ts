import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import {
  defaultShoppingListName,
  shoppingListInputSchema,
  type ShoppingListDto,
  type ShoppingListInput,
} from '@gepurzel/shared';
import { PrismaService } from '../prisma/prisma.service';

/** Einkaufslisten des Haushalts (z. B. Wocheneinkauf, Drogerie). */
@Injectable()
export class ListsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Alle Listen mit Anzahl offener Artikel; ein Haushalt ohne Liste bekommt eine Startliste. */
  async list(householdId: string): Promise<ShoppingListDto[]> {
    let rows = await this.find(householdId);
    if (rows.length === 0) {
      await this.prisma.shoppingList.create({
        data: { householdId, name: defaultShoppingListName },
      });
      rows = await this.find(householdId);
    }
    return rows.map((row) => ({ id: row.id, name: row.name, openCount: row._count.items }));
  }

  async create(householdId: string, raw: ShoppingListInput): Promise<ShoppingListDto> {
    const input = shoppingListInputSchema.parse(raw);
    const last = await this.prisma.shoppingList.findFirst({
      where: { householdId },
      orderBy: { position: 'desc' },
    });
    const row = await this.prisma.shoppingList.create({
      data: { householdId, name: input.name, position: (last?.position ?? -1) + 1 },
    });
    return { id: row.id, name: row.name, openCount: 0 };
  }

  async update(householdId: string, id: string, raw: ShoppingListInput): Promise<ShoppingListDto> {
    const input = shoppingListInputSchema.parse(raw);
    await this.get(householdId, id);
    await this.prisma.shoppingList.update({ where: { id }, data: { name: input.name } });
    const [updated] = (await this.list(householdId)).filter((l) => l.id === id);
    return updated!;
  }

  /** Löscht eine Liste samt ihrer Artikel. Die letzte Liste bleibt immer bestehen. */
  async remove(householdId: string, id: string): Promise<void> {
    await this.get(householdId, id);
    const count = await this.prisma.shoppingList.count({ where: { householdId } });
    if (count <= 1) throw new BadRequestException('Mindestens eine Einkaufsliste muss bleiben');
    await this.prisma.shoppingList.delete({ where: { id } });
  }

  private find(householdId: string) {
    return this.prisma.shoppingList.findMany({
      where: { householdId },
      orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
      include: { _count: { select: { items: { where: { doneAt: null } } } } },
    });
  }

  private async get(householdId: string, id: string) {
    const row = await this.prisma.shoppingList.findFirst({ where: { id, householdId } });
    if (!row) throw new NotFoundException('Einkaufsliste nicht gefunden');
    return row;
  }
}
