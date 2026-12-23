import { Injectable } from '@nestjs/common';
import {
  combineQuantity,
  identifyIngredient,
  type Amount,
  type QuantityUnit,
  type ShoppingNeed,
} from '@gepurzel/shared';
import type { Prisma } from '../generated/prisma/client';
import { CatalogService } from './catalog.service';
import { ShoppingService } from './shopping.service';

type Tx = Prisma.TransactionClient;
type NeedRow = {
  id: string;
  entryId: string;
  itemId: string;
  key: string;
  amount: number | null;
  unit: string | null;
};
type ItemRow = {
  id: string;
  name: string;
  quantity: string | null;
  ownQuantity: string | null;
  planQuantity: string | null;
  fromPlan: boolean;
  doneAt: Date | null;
  needs: NeedRow[];
};

const amountOf = (need: { amount: number | null; unit: string | null }): Amount => ({
  amount: need.amount,
  unit: need.unit as QuantityUnit | null,
});

/**
 * Bedarf aus Gerichten auf der Einkaufsliste. Jede Menge behält ihre Herkunft (MealNeed), damit
 * spätere Änderungen am Wochenplan genau diese Menge anpassen. Zwei Regeln gelten immer:
 * Gekauftes bleibt, wie es ist, und von Hand geänderte Mengen gehören ab dann der Person.
 * Alle Methoden laufen in der Transaktion des Aufrufers.
 */
@Injectable()
export class NeedsService {
  constructor(
    private readonly shopping: ShoppingService,
    private readonly catalog: CatalogService,
  ) {}

  /** Wurde die Menge seit dem Wochenplan von Hand geändert? Dann den Bezug lösen. */
  private async settle(tx: Tx, item: ItemRow): Promise<void> {
    if (item.needs.length === 0 || item.quantity === item.planQuantity) return;
    await tx.mealNeed.deleteMany({ where: { itemId: item.id } });
    await tx.shoppingItem.update({
      where: { id: item.id },
      data: { ownQuantity: null, planQuantity: null, fromPlan: false },
    });
    Object.assign(item, { needs: [], ownQuantity: null, planQuantity: null, fromPlan: false });
  }

  /**
   * Setzt Bedarf auf die Liste: passende Mengen werden addiert, sonst entsteht ein eigener
   * Eintrag. Ohne `entryId` (Rezept direkt einkaufen) wird die Menge eine eigene des Haushalts.
   */
  async add(
    tx: Tx,
    target: { householdId: string; userId: string; listId: string; entryId: string | null },
    needs: readonly ShoppingNeed[],
  ): Promise<string[]> {
    const { householdId, listId, entryId } = target;
    const items: ItemRow[] = await tx.shoppingItem.findMany({
      where: { householdId, listId },
      include: { needs: true },
      orderBy: { createdAt: 'asc' },
    });
    const keyOf = (item: ItemRow) => identifyIngredient(item.name, this.catalog.index).key;
    const added: string[] = [];

    for (const need of needs) {
      added.push(need.name);
      const category = await this.shopping.rememberArticle(householdId, need.name, undefined, tx);
      const matching = items.filter((i) => keyOf(i) === need.key);
      let done = false;
      for (const item of matching.filter((i) => i.doneAt === null)) {
        await this.settle(tx, item);
        const planned = item.needs.length > 0;
        const own = planned ? item.ownQuantity : item.quantity;
        const quantity = combineQuantity(own, [...item.needs.map(amountOf), need]);
        if (quantity === undefined) continue;
        const data = entryId
          ? { quantity, planQuantity: quantity, ownQuantity: own }
          : planned
            ? {
                quantity,
                planQuantity: quantity,
                ownQuantity: combineQuantity(own, [need]) ?? own,
                fromPlan: false,
              }
            : { quantity };
        await tx.shoppingItem.update({ where: { id: item.id }, data });
        Object.assign(item, data);
        if (entryId) item.needs.push(await this.record(tx, entryId, item.id, need));
        done = true;
        break;
      }
      if (done) continue;

      const quantity = combineQuantity(null, [need]) ?? null;
      const data = {
        quantity,
        category,
        doneAt: null,
        ownQuantity: null,
        planQuantity: entryId ? quantity : null,
        fromPlan: entryId !== null,
      };
      // Früher Gekauftes wiederverwenden, außer es deckt schon den Bedarf eines Gerichts
      const bought = matching.find((i) => i.doneAt !== null && i.needs.length === 0);
      const row = bought
        ? await tx.shoppingItem.update({ where: { id: bought.id }, data })
        : await tx.shoppingItem.create({
            data: { householdId, listId, createdById: target.userId, name: need.name, ...data },
          });
      const item: ItemRow = bought ? Object.assign(bought, data) : { ...row, needs: [] };
      if (!bought) items.push(item);
      if (entryId) item.needs.push(await this.record(tx, entryId, item.id, need));
    }
    return added;
  }

  private record(tx: Tx, entryId: string, itemId: string, need: ShoppingNeed) {
    return tx.mealNeed.create({
      data: { entryId, itemId, key: need.key, amount: need.amount, unit: need.unit },
    });
  }

  /**
   * Nimmt den offenen Bedarf eines Gerichts wieder von der Liste. Liefert, was davon schon
   * gekauft ist; das bleibt unangetastet.
   */
  async release(tx: Tx, entryId: string): Promise<NeedRow[]> {
    const needs = await tx.mealNeed.findMany({
      where: { entryId },
      include: { item: { include: { needs: true } } },
    });
    const items = new Map(needs.map((n) => [n.itemId, n.item as ItemRow]));
    const bought: NeedRow[] = [];
    for (const item of items.values()) {
      if (item.doneAt !== null) {
        bought.push(...item.needs.filter((n) => n.entryId === entryId));
        continue;
      }
      await this.settle(tx, item);
      if (item.needs.length === 0) continue;
      const rest = item.needs.filter((n) => n.entryId !== entryId);
      if (rest.length === 0 && item.fromPlan && item.ownQuantity === null) {
        await tx.shoppingItem.delete({ where: { id: item.id } });
        continue;
      }
      await tx.mealNeed.deleteMany({ where: { itemId: item.id, entryId } });
      const quantity = combineQuantity(item.ownQuantity, rest.map(amountOf)) ?? item.ownQuantity;
      await tx.shoppingItem.update({
        where: { id: item.id },
        data: rest.length
          ? { quantity, planQuantity: quantity }
          : { quantity, planQuantity: null, ownQuantity: null },
      });
    }
    return bought;
  }

  /** Passt die Liste an ein geändertes Gericht an; schon Gekauftes wird angerechnet */
  async replace(
    tx: Tx,
    target: { householdId: string; userId: string; listId: string; entryId: string },
    needs: readonly ShoppingNeed[],
  ): Promise<void> {
    const bought = await this.release(tx, target.entryId);
    const open = needs.flatMap((need): ShoppingNeed[] => {
      const covered = bought.filter((b) => b.key === need.key);
      if (covered.length === 0) return [need];
      if (need.amount === null) return [];
      const same = covered.filter((b) => b.unit === need.unit);
      const rest = need.amount - same.reduce((sum, b) => sum + (b.amount ?? 0), 0);
      return rest > 0.01 ? [{ ...need, amount: rest }] : [];
    });
    await this.add(tx, target, open);
  }
}
