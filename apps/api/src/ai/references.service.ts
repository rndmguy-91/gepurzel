import { Injectable } from '@nestjs/common';
import type { AiReference, AiReferenceKey, AiResolvedReference } from '@gepurzel/shared';
import { EventsService } from '../calendar/events.service';
import { RecipesService } from '../meals/recipes.service';
import { RemindersService } from '../reminders/reminders.service';
import { ListsService } from '../shopping/lists.service';
import { ShoppingService } from '../shopping/shopping.service';
import { TodosService } from '../todos/todos.service';

const byId = <T extends { id: string }>(rows: T[]) => new Map(rows.map((row) => [row.id, row]));

/**
 * Verweise des Assistenten auf Objekte der App: aus Typ und Kennung wird der aktuelle Stand
 * im Haushalt der Sitzung. Fremde und gelöschte Objekte gelten als nicht verfügbar.
 */
@Injectable()
export class ReferencesService {
  constructor(
    private readonly todos: TodosService,
    private readonly events: EventsService,
    private readonly reminders: RemindersService,
    private readonly lists: ListsService,
    private readonly items: ShoppingService,
    private readonly recipes: RecipesService,
  ) {}

  async resolve(householdId: string, refs: AiReferenceKey[]): Promise<AiResolvedReference[]> {
    const ids = (type: AiReferenceKey['type']) =>
      refs.filter((r) => r.type === type).map((r) => r.id);
    const [reminders, items, recipes] = await Promise.all([
      this.reminders.byIds(householdId, ids('reminder')).then(byId),
      this.items.byIds(householdId, ids('shopping_item')).then(byId),
      this.recipes.byIds(householdId, ids('recipe')).then(byId),
    ]);
    // Eine Erinnerung an Termin oder Aufgabe öffnet diese: den Bezug gleich mitliefern
    const anchors = [...reminders.values()];
    const [tasks, events, lists] = await Promise.all([
      this.todos
        .byIds(householdId, [...ids('task'), ...anchors.flatMap((r) => r.todoId ?? [])])
        .then(byId),
      this.events
        .byIds(householdId, [...ids('event'), ...anchors.flatMap((r) => r.eventId ?? [])])
        .then(byId),
      items.size || ids('shopping_list').length
        ? this.lists.list(householdId).then(byId)
        : new Map<string, never>(),
    ]);

    return refs.map(({ type, id }): AiResolvedReference => {
      switch (type) {
        case 'task':
          return { type, id, task: tasks.get(id) ?? null };
        case 'event':
          return { type, id, event: events.get(id) ?? null };
        case 'reminder': {
          const reminder = reminders.get(id) ?? null;
          return {
            type,
            id,
            reminder,
            task: tasks.get(reminder?.todoId ?? '') ?? null,
            event: events.get(reminder?.eventId ?? '') ?? null,
          };
        }
        case 'shopping_list':
          return { type, id, list: lists.get(id) ?? null };
        case 'recipe':
          return { type, id, recipe: recipes.get(id) ?? null };
        case 'shopping_item': {
          const item = items.get(id) ?? null;
          return { type, id, item, list: lists.get(item?.listId ?? '') ?? null };
        }
      }
    });
  }

  /** Verweise einer Antwort: je Objekt einer (angelegt schlägt geändert), mit aktuellem Stand */
  async forReply(
    householdId: string,
    refs: AiReference[],
  ): Promise<{ references: AiReference[]; resolved: AiResolvedReference[] }> {
    const unique = new Map<string, AiReference>();
    for (const ref of refs) {
      const key = `${ref.type}:${ref.id}`;
      const before = unique.get(key);
      unique.set(key, before ? { ...ref, action: before.action } : ref);
    }
    const references = [...unique.values()];
    return { references, resolved: await this.resolve(householdId, references) };
  }
}
