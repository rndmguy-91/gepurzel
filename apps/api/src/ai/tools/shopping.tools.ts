import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import { ListsService } from '../../shopping/lists.service';
import { ShoppingService } from '../../shopping/shopping.service';
import { idParam } from './tool-helpers';
import { defineTool, ToolError, type ToolContext, type ToolSet } from './tool.types';

/** Einkaufslisten: abrufen und Artikel hinzufügen */
@Injectable()
export class ShoppingTools implements ToolSet {
  constructor(
    private readonly lists: ListsService,
    private readonly items: ShoppingService,
  ) {}

  /** Gewünschte Liste; ohne Angabe nur, wenn es genau eine gibt */
  private async list(id: string | null, ctx: ToolContext) {
    const lists = await this.lists.list(ctx.householdId);
    if (id) {
      const list = lists.find((l) => l.id === id);
      if (!list) throw new ToolError('Einkaufsliste nicht gefunden.');
      return list;
    }
    if (lists.length === 1) return lists[0]!;
    throw new ToolError(
      `Es gibt mehrere Einkaufslisten (${lists.map((l) => l.name).join(', ')}). Bitte list_shopping_lists nutzen und die passende wählen oder nachfragen.`,
    );
  }

  tools() {
    return [
      defineTool({
        name: 'list_shopping_lists',
        description: 'Einkaufslisten des Haushalts mit Anzahl offener Artikel.',
        parameters: z.strictObject({}),
        kind: 'read',
        affects: [],
        execute: async (_p, ctx) => ({
          data: { lists: await this.lists.list(ctx.householdId) },
        }),
      }),

      defineTool({
        name: 'add_shopping_items',
        description:
          'Einen oder mehrere Artikel auf eine Einkaufsliste setzen. Bereits vorhandene Artikel werden nicht doppelt angelegt.',
        parameters: z.strictObject({
          list_id: idParam('der Einkaufsliste')
            .nullable()
            .describe('ID der Liste; null nur, wenn es genau eine Liste gibt'),
          items: z
            .array(
              z.strictObject({
                name: z.string().trim().min(1).max(120).describe('Artikel, z. B. "Milch"'),
                quantity: z
                  .string()
                  .max(40)
                  .nullable()
                  .describe('Menge, z. B. "2 l", "500 g", "3x"; null = ohne'),
              }),
            )
            .min(1)
            .max(30),
        }),
        kind: 'write',
        affects: ['shopping'],
        execute: async (p, ctx) => {
          const list = await this.list(p.list_id, ctx);
          const added: string[] = [];
          let last = '';
          for (const item of p.items) {
            const saved = await this.items.add(ctx.householdId, ctx.userId, {
              listId: list.id,
              name: item.name,
              quantity: item.quantity,
            });
            last = saved.id;
            added.push(saved.quantity ? `${saved.name} (${saved.quantity})` : saved.name);
          }
          return {
            data: { list: list.name, added },
            label:
              added.length === 1
                ? `${added[0]} auf „${list.name}“`
                : `${added.length} Artikel auf „${list.name}“`,
            // Ein Artikel für sich, mehrere als eine Zeile zur Liste
            references: [
              added.length === 1
                ? { type: 'shopping_item', id: last, action: 'created', title: added[0]! }
                : {
                    type: 'shopping_list',
                    id: list.id,
                    action: 'updated',
                    title: list.name,
                    note: added.join(', '),
                  },
            ],
          };
        },
      }),
    ];
  }
}
