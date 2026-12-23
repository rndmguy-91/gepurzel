import { Injectable, NotFoundException } from '@nestjs/common';
import { defaultMealSettings, mealSettingsSchema, type MealSettings } from '@gepurzel/shared';
import type { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';

/** Dauerhafte Vorgaben für die Wochenplanung, je Haushalt */
@Injectable()
export class MealSettingsService {
  constructor(private readonly prisma: PrismaService) {}

  async get(householdId: string): Promise<MealSettings> {
    const row = await this.prisma.mealSettings.findUnique({ where: { householdId } });
    if (!row) return defaultMealSettings;
    // Die Liste steht in einer eigenen Spalte: wird sie gelöscht, ist hier null
    return mealSettingsSchema.parse({
      ...defaultMealSettings,
      ...(row.data as object),
      shoppingListId: row.shoppingListId,
    });
  }

  async save(householdId: string, raw: MealSettings): Promise<MealSettings> {
    const { shoppingListId, ...data } = mealSettingsSchema.parse(raw);
    if (shoppingListId) await this.assertList(householdId, shoppingListId);
    await this.prisma.mealSettings.upsert({
      where: { householdId },
      create: { householdId, data, shoppingListId },
      update: { data, shoppingListId },
    });
    return this.get(householdId);
  }

  async assertList(
    householdId: string,
    listId: string,
    db: Prisma.TransactionClient = this.prisma,
  ): Promise<void> {
    const list = await db.shoppingList.findFirst({ where: { id: listId, householdId } });
    if (!list) throw new NotFoundException('Einkaufsliste nicht gefunden');
  }
}
