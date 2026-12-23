import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import {
  articleKey,
  catalogIcon,
  categorize,
  isKnownIcon,
  shoppingItemInputSchema,
  shoppingItemUpdateSchema,
  type ShoppingArticleDto,
  type ShoppingCategory,
  type ShoppingItemDto,
  type ShoppingItemInput,
  type ShoppingItemUpdate,
} from '@gepurzel/shared';
import type { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CatalogService } from './catalog.service';

type ItemRow = {
  id: string;
  listId: string;
  name: string;
  quantity: string | null;
  category: string;
  doneAt: Date | null;
};

/** Selbst gewählte Icons eines Haushalts nach Artikelschlüssel */
type OwnIcons = ReadonlyMap<string, string>;

const RECENT_DONE = 30;

@Injectable()
export class ShoppingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly catalog: CatalogService,
  ) {}

  private toDto(row: ItemRow, icons: OwnIcons): ShoppingItemDto {
    return {
      id: row.id,
      listId: row.listId,
      name: row.name,
      quantity: row.quantity,
      category: row.category as ShoppingCategory,
      icon: icons.get(articleKey(row.name)) ?? catalogIcon(row.name, this.catalog.index),
      done: row.doneAt !== null,
      doneAt: row.doneAt?.toISOString() ?? null,
    };
  }

  private async ownIcons(householdId: string): Promise<OwnIcons> {
    const rows = await this.prisma.shoppingArticle.findMany({
      where: { householdId, icon: { not: null } },
      select: { key: true, icon: true },
    });
    return new Map(rows.map((row) => [row.key, row.icon!]));
  }

  /** Offene Artikel einer Liste und ihre zuletzt gekauften (zum schnellen erneuten Hinzufügen). */
  async list(householdId: string, listId: string): Promise<ShoppingItemDto[]> {
    await this.assertList(householdId, listId);
    const [open, done, icons] = await Promise.all([
      this.prisma.shoppingItem.findMany({
        where: { householdId, listId, doneAt: null },
        orderBy: { createdAt: 'asc' },
      }),
      this.prisma.shoppingItem.findMany({
        where: { householdId, listId, doneAt: { not: null } },
        orderBy: { doneAt: 'desc' },
        take: RECENT_DONE,
      }),
      this.ownIcons(householdId),
    ]);
    return [...open, ...done].map((row) => this.toDto(row, icons));
  }

  async byIds(householdId: string, ids: string[]): Promise<ShoppingItemDto[]> {
    if (ids.length === 0) return [];
    const rows = await this.prisma.shoppingItem.findMany({
      where: { householdId, id: { in: ids } },
    });
    const icons = await this.ownIcons(householdId);
    return rows.map((row) => this.toDto(row, icons));
  }

  /**
   * Fügt einen Artikel zu einer Liste hinzu. Gibt es ihn dort schon (offen oder zuletzt
   * gekauft), wird dieser Eintrag wiederverwendet statt einen doppelten anzulegen.
   */
  async add(householdId: string, userId: string, raw: ShoppingItemInput): Promise<ShoppingItemDto> {
    const input = shoppingItemInputSchema.parse(raw);
    await this.assertList(householdId, input.listId);
    // Eigener Artikel des Haushalts: merkt sich auch unbekannte Begriffe und korrigierte Kategorien
    const category = await this.rememberArticle(householdId, input.name, input.category);
    const existing = await this.prisma.shoppingItem.findFirst({
      where: {
        householdId,
        listId: input.listId,
        name: { equals: input.name, mode: 'insensitive' },
      },
      orderBy: [{ doneAt: { sort: 'asc', nulls: 'first' } }],
    });
    if (existing) {
      const row = await this.prisma.shoppingItem.update({
        where: { id: existing.id },
        data: {
          doneAt: null,
          quantity: input.quantity ?? (existing.doneAt ? null : existing.quantity),
          category,
          // Erneut gewünscht nach dem Kauf: ab jetzt ein eigener Eintrag, kein Bedarf des Wochenplans
          ...(existing.doneAt
            ? { ownQuantity: null, planQuantity: null, fromPlan: false, needs: { deleteMany: {} } }
            : {}),
        },
      });
      return this.toDto(row, await this.ownIcons(householdId));
    }
    const row = await this.prisma.shoppingItem.create({
      data: {
        householdId,
        listId: input.listId,
        createdById: userId,
        name: input.name,
        quantity: input.quantity ?? null,
        category,
      },
    });
    return this.toDto(row, await this.ownIcons(householdId));
  }

  async update(householdId: string, id: string, raw: ShoppingItemUpdate): Promise<ShoppingItemDto> {
    const input = shoppingItemUpdateSchema.parse(raw);
    if (input.icon && !isKnownIcon(input.icon, this.catalog.index)) {
      throw new BadRequestException('Dieses Icon gibt es nicht');
    }
    const existing = await this.prisma.shoppingItem.findFirst({ where: { id, householdId } });
    if (!existing) throw new NotFoundException('Artikel nicht gefunden');
    const row = await this.prisma.shoppingItem.update({
      where: { id },
      data: {
        quantity: input.quantity,
        ...(input.category ? { category: input.category } : {}),
        ...(input.done === undefined ? {} : { doneAt: input.done ? new Date() : null }),
      },
    });
    if (input.category || input.icon) {
      // Kategorie und Icon gelten auch für künftige Einträge desselben Artikels
      const key = articleKey(existing.name);
      const chosen = {
        ...(input.category ? { category: input.category } : {}),
        ...(input.icon ? { icon: input.icon } : {}),
      };
      await this.prisma.shoppingArticle.upsert({
        where: { householdId_key: { householdId, key } },
        create: { householdId, name: existing.name, key, category: existing.category, ...chosen },
        update: chosen,
      });
    }
    return this.toDto(row, await this.ownIcons(householdId));
  }

  private async assertList(householdId: string, listId: string): Promise<void> {
    const list = await this.prisma.shoppingList.findFirst({ where: { id: listId, householdId } });
    if (!list) throw new NotFoundException('Einkaufsliste nicht gefunden');
  }

  /** Artikel des Haushalts für Vorschläge, meistgenutzte zuerst. */
  async articles(householdId: string): Promise<ShoppingArticleDto[]> {
    const rows = await this.prisma.shoppingArticle.findMany({
      where: { householdId },
      orderBy: [{ useCount: 'desc' }, { lastUsedAt: 'desc' }],
      take: 500,
    });
    return rows.map((row) => ({
      name: row.name,
      category: row.category as ShoppingCategory,
      icon: row.icon,
      useCount: row.useCount,
    }));
  }

  /**
   * Zählt die Nutzung eines Artikels hoch oder legt ihn an und liefert seine Kategorie:
   * ausdrücklich angegeben > früher vom Haushalt gewählt > Katalog > „Sonstiges“.
   */
  async rememberArticle(
    householdId: string,
    name: string,
    category?: ShoppingCategory,
    db: Prisma.TransactionClient = this.prisma,
  ): Promise<ShoppingCategory> {
    const key = articleKey(name);
    const row = await db.shoppingArticle.upsert({
      where: { householdId_key: { householdId, key } },
      create: {
        householdId,
        name,
        key,
        category: category ?? categorize(name, this.catalog.index),
      },
      update: {
        useCount: { increment: 1 },
        lastUsedAt: new Date(),
        ...(category ? { category } : {}),
      },
    });
    return row.category as ShoppingCategory;
  }

  async remove(householdId: string, id: string): Promise<void> {
    const { count } = await this.prisma.shoppingItem.deleteMany({ where: { id, householdId } });
    if (!count) throw new NotFoundException('Artikel nicht gefunden');
  }
}
