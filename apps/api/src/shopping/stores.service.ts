import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import {
  completeCategoryOrder,
  defaultStoreNames,
  shoppingStoreInputSchema,
  standardCategoryOrder,
  type ShoppingStoreDto,
  type ShoppingStoreInput,
} from '@gepurzel/shared';
import { PrismaService } from '../prisma/prisma.service';

type StoreRow = { id: string; name: string; categoryOrder: string[] };

export function toStoreDto(row: StoreRow): ShoppingStoreDto {
  return { id: row.id, name: row.name, categoryOrder: completeCategoryOrder(row.categoryOrder) };
}

/** Supermärkte des Haushalts mit ihrer Laufreihenfolge der Kategorien. */
@Injectable()
export class StoresService {
  constructor(private readonly prisma: PrismaService) {}

  /** Liste der Märkte; ein Haushalt ohne Märkte bekommt beim ersten Abruf die Startmärkte. */
  async list(householdId: string): Promise<ShoppingStoreDto[]> {
    let rows = await this.find(householdId);
    if (rows.length === 0) {
      await this.prisma.shoppingStore.createMany({
        data: defaultStoreNames.map((name, position) => ({
          householdId,
          name,
          position,
          categoryOrder: standardCategoryOrder,
        })),
      });
      rows = await this.find(householdId);
    }
    return rows.map(toStoreDto);
  }

  async create(householdId: string, raw: ShoppingStoreInput): Promise<ShoppingStoreDto> {
    const input = shoppingStoreInputSchema.parse(raw);
    const last = await this.prisma.shoppingStore.findFirst({
      where: { householdId },
      orderBy: { position: 'desc' },
    });
    const row = await this.prisma.shoppingStore.create({
      data: {
        householdId,
        name: input.name,
        position: (last?.position ?? -1) + 1,
        categoryOrder: completeCategoryOrder(input.categoryOrder ?? standardCategoryOrder),
      },
    });
    return toStoreDto(row);
  }

  async update(
    householdId: string,
    id: string,
    raw: ShoppingStoreInput,
  ): Promise<ShoppingStoreDto> {
    const input = shoppingStoreInputSchema.parse(raw);
    await this.get(householdId, id);
    const row = await this.prisma.shoppingStore.update({
      where: { id },
      data: {
        name: input.name,
        ...(input.categoryOrder
          ? { categoryOrder: completeCategoryOrder(input.categoryOrder) }
          : {}),
      },
    });
    return toStoreDto(row);
  }

  async remove(householdId: string, id: string): Promise<void> {
    await this.get(householdId, id);
    const count = await this.prisma.shoppingStore.count({ where: { householdId } });
    if (count <= 1) throw new BadRequestException('Mindestens ein Markt muss bleiben');
    await this.prisma.shoppingStore.delete({ where: { id } });
  }

  private find(householdId: string) {
    return this.prisma.shoppingStore.findMany({
      where: { householdId },
      orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
    });
  }

  private async get(householdId: string, id: string) {
    const row = await this.prisma.shoppingStore.findFirst({ where: { id, householdId } });
    if (!row) throw new NotFoundException('Markt nicht gefunden');
    return row;
  }
}
