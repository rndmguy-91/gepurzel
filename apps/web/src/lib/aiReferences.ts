import {
  currentSlot,
  localDateTime,
  localIsoDate,
  minuteToTime,
  reminderTitle,
  type AiReference,
  type AiResolvedReference,
  type Member,
} from '@gepurzel/shared';
import { recipeFacts } from '../meals/format';
import { dueLabel } from '../todos/schedule';
import { formatTime } from './dates';

const longDate = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'long' });

const ACTIONS: Record<AiReference['type'], Record<AiReference['action'], string>> = {
  task: { created: 'Aufgabe erstellt', updated: 'Aufgabe geändert' },
  event: { created: 'Termin erstellt', updated: 'Termin geändert' },
  reminder: { created: 'Erinnerung erstellt', updated: 'Erinnerung geändert' },
  shopping_list: { created: 'Einkaufsliste erstellt', updated: 'Einkaufsliste ergänzt' },
  shopping_item: { created: 'Artikel hinzugefügt', updated: 'Artikel geändert' },
  recipe: { created: 'Rezept gespeichert', updated: 'Rezept geändert' },
};

const join = (...parts: (string | null | undefined | false)[]) => parts.filter(Boolean).join(' · ');

/** „Für Jannik“; nichts, wenn es alle betrifft */
function forWhom(ids: string[], members: Member[]): string | null {
  const names = members.filter((m) => ids.includes(m.id)).map((m) => m.displayName);
  if (names.length === 0 || names.length === members.length) return null;
  return `Für ${names.join(' und ')}`;
}

/** Texte einer Verlinkung aus dem aktuellen Stand des Objekts */
export function describeReference(
  reference: AiReference,
  resolved: AiResolvedReference | undefined,
  members: Member[],
  today = localIsoDate(new Date()),
): { available: boolean; action: string; title: string; detail: string } {
  const base = {
    available: false,
    action: ACTIONS[reference.type][reference.action],
    title: reference.title,
    detail: '',
  };
  const found = (title: string, detail: string) => ({ ...base, available: true, title, detail });
  switch (resolved?.type) {
    case 'task': {
      const { task } = resolved;
      if (!task) return base;
      const slot = currentSlot(task, today);
      return found(
        task.title,
        join(
          slot && longDate.format(localDateTime(slot.plannedDate)),
          slot?.startMinute != null && `${minuteToTime(slot.startMinute)} Uhr`,
          slot?.location,
          !slot && dueLabel(task, today),
          forWhom(task.assigneeIds, members),
        ) || 'Ohne Termin',
      );
    }
    case 'event': {
      const { event } = resolved;
      if (!event) return base;
      const start = new Date(event.startsAt);
      return found(
        event.title,
        join(
          longDate.format(start),
          event.allDay ? 'Ganztägig' : `${formatTime.format(start)} Uhr`,
          event.location,
        ),
      );
    }
    case 'reminder': {
      const { reminder } = resolved;
      if (!reminder) return base;
      return found(
        reminderTitle(reminder),
        join(
          longDate.format(localDateTime(reminder.fireDate)),
          reminder.fireMinute !== null && `${minuteToTime(reminder.fireMinute)} Uhr`,
          forWhom(reminder.personIds, members),
        ),
      );
    }
    case 'shopping_list': {
      const { list } = resolved;
      return list ? found(list.name, reference.note ?? '') : base;
    }
    case 'shopping_item': {
      const { item, list } = resolved;
      if (!item || !list) return base;
      return found(join(item.name, item.quantity), `Auf „${list.name}“`);
    }
    case 'recipe':
      return resolved.recipe
        ? found(
            resolved.recipe.content.title,
            join(...recipeFacts(resolved.recipe.content)) || 'In euren Rezepten',
          )
        : base;
    default:
      return base;
  }
}
