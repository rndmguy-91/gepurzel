import { Injectable, NotFoundException } from '@nestjs/common';
import {
  categorize,
  shoppingItemInputSchema,
  shoppingItemUpdateSchema,
  type ShoppingCategory,
  type ShoppingItemDto,
  type ShoppingItemInput,
  type ShoppingItemUpdate,
} from '@gepurzel/shared';
import { PrismaService } from '../prisma/prisma.service';

type ItemRow = {
  id: string;
  name: string;
  quantity: string | null;
  category: string;
  doneAt: Date | null;
};

const RECENT_DONE = 30;

export function toItemDto(row: ItemRow): ShoppingItemDto {
  return {
    id: row.id,
    name: row.name,
    quantity: row.quantity,
    category: row.category as ShoppingCategory,
    done: row.doneAt !== null,
    doneAt: row.doneAt?.toISOString() ?? null,
  };
}

@Injectable()
export class ShoppingService {
  constructor(private readonly prisma: PrismaService) {}

  /** Offene Artikel und die zuletzt gekauften (zum schnellen erneuten Hinzufügen). */
  async list(householdId: string): Promise<ShoppingItemDto[]> {
    const [open, done] = await Promise.all([
      this.prisma.shoppingItem.findMany({
        where: { householdId, doneAt: null },
        orderBy: { createdAt: 'asc' },
      }),
      this.prisma.shoppingItem.findMany({
        where: { householdId, doneAt: { not: null } },
        orderBy: { doneAt: 'desc' },
        take: RECENT_DONE,
      }),
    ]);
    return [...open, ...done].map(toItemDto);
  }

  /**
   * Fügt einen Artikel hinzu. Gibt es ihn schon (offen oder zuletzt gekauft),
   * wird dieser Eintrag wiederverwendet statt einen doppelten anzulegen.
   */
  async add(householdId: string, userId: string, raw: ShoppingItemInput): Promise<ShoppingItemDto> {
    const input = shoppingItemInputSchema.parse(raw);
    const existing = await this.prisma.shoppingItem.findFirst({
      where: { householdId, name: { equals: input.name, mode: 'insensitive' } },
      orderBy: [{ doneAt: { sort: 'asc', nulls: 'first' } }],
    });
    if (existing) {
      const row = await this.prisma.shoppingItem.update({
        where: { id: existing.id },
        data: {
          doneAt: null,
          quantity: input.quantity ?? (existing.doneAt ? null : existing.quantity),
          ...(input.category ? { category: input.category } : {}),
        },
      });
      return toItemDto(row);
    }
    const row = await this.prisma.shoppingItem.create({
      data: {
        householdId,
        createdById: userId,
        name: input.name,
        quantity: input.quantity ?? null,
        category: input.category ?? categorize(input.name),
      },
    });
    return toItemDto(row);
  }

  async update(householdId: string, id: string, raw: ShoppingItemUpdate): Promise<ShoppingItemDto> {
    const input = shoppingItemUpdateSchema.parse(raw);
    const existing = await this.prisma.shoppingItem.findFirst({ where: { id, householdId } });
    if (!existing) throw new NotFoundException('Artikel nicht gefunden');
    const row = await this.prisma.shoppingItem.update({
      where: { id },
      data: {
        quantity: input.quantity,
        ...(input.done === undefined ? {} : { doneAt: input.done ? new Date() : null }),
      },
    });
    return toItemDto(row);
  }

  async remove(householdId: string, id: string): Promise<void> {
    const { count } = await this.prisma.shoppingItem.deleteMany({ where: { id, householdId } });
    if (!count) throw new NotFoundException('Artikel nicht gefunden');
  }
}
