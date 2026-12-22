import { currentSlot, type ProjectDto, type TodoDto } from '@gepurzel/shared';

/** Ansichten der Aufgabenverwaltung (Chip-Reihe über der Liste) */
export const TASK_FILTERS = [
  { value: 'offen', label: 'Offen' },
  { value: 'meine', label: 'Meine' },
  { value: 'gemeinsam', label: 'Gemeinsam' },
  { value: 'heute', label: 'Heute' },
  { value: 'ueberfaellig', label: 'Überfällig' },
  { value: 'geplant', label: 'Geplant' },
  { value: 'ungeplant', label: 'Ungeplant' },
  { value: 'projekt', label: 'Nach Projekt' },
  { value: 'erledigt', label: 'Erledigt' },
] as const;
export type TaskFilter = (typeof TASK_FILTERS)[number]['value'];

export type TaskGroup = { title: string; todos: TodoDto[] };

/** Sortierschlüssel: erster Termin (Tag, dann Uhrzeit; ohne Uhrzeit zuerst), sonst Fälligkeit */
const when = (t: TodoDto) =>
  `${t.slots[0]?.plannedDate ?? t.dueDate ?? '9999'}-${String(t.slots[0]?.startMinute ?? -1).padStart(4, '0')}`;
const byWhen = (a: TodoDto, b: TodoDto) => when(a).localeCompare(when(b));

/** Für heute dran: heute eingeplant oder fällig, verpasst oder überfällig */
const isToday = (t: TodoDto, today: string) =>
  (currentSlot(t, today)?.plannedDate ?? '9999') <= today ||
  (t.dueDate !== null && t.dueDate <= today);

/**
 * Gruppen der Aufgabenliste je Ansicht. Jede Aufgabe steht höchstens in einer Gruppe.
 * „Offen“ gliedert nach Heute, Geplant und Ohne Planung; „Nach Projekt“ nach Projekten.
 */
export function groupTasks(
  todos: TodoDto[],
  filter: TaskFilter,
  { today, meId, projects }: { today: string; meId: string; projects: ProjectDto[] },
): TaskGroup[] {
  const open = todos.filter((t) => !t.done);
  const flat = (title: string, list: TodoDto[]) => [{ title, todos: [...list].sort(byWhen) }];
  let groups: TaskGroup[];
  switch (filter) {
    case 'meine':
      // mir zugeordnet oder allen (leere Zuordnung)
      groups = flat(
        'Meine Aufgaben',
        open.filter((t) => t.assigneeIds.length === 0 || t.assigneeIds.includes(meId)),
      );
      break;
    case 'gemeinsam':
      groups = flat(
        'Gemeinsame Aufgaben',
        open.filter((t) => t.assigneeIds.length !== 1),
      );
      break;
    case 'heute':
      groups = flat(
        'Heute',
        open.filter((t) => isToday(t, today)),
      );
      break;
    case 'ueberfaellig':
      groups = flat(
        'Überfällig',
        open.filter((t) => t.dueDate !== null && t.dueDate < today),
      );
      break;
    case 'geplant':
      groups = flat(
        'Geplant',
        open.filter((t) => t.slots.length > 0),
      );
      break;
    case 'ungeplant':
      groups = flat(
        'Ungeplant',
        open.filter((t) => t.slots.length === 0),
      );
      break;
    case 'erledigt':
      groups = [
        {
          title: 'Erledigt',
          todos: todos
            .filter((t) => t.done)
            .sort((a, b) => (b.doneAt ?? '').localeCompare(a.doneAt ?? '')),
        },
      ];
      break;
    case 'projekt':
      groups = [
        ...projects.map((p) => ({
          title: p.name,
          todos: open.filter((t) => t.projectId === p.id).sort(byWhen),
        })),
        { title: 'Ohne Projekt', todos: open.filter((t) => !t.projectId).sort(byWhen) },
      ];
      break;
    default:
      groups = [
        { title: 'Heute', todos: open.filter((t) => isToday(t, today)).sort(byWhen) },
        {
          title: 'Geplant',
          todos: open.filter((t) => !isToday(t, today) && t.slots.length > 0).sort(byWhen),
        },
        {
          title: 'Ohne Planung',
          todos: open.filter((t) => !isToday(t, today) && t.slots.length === 0).sort(byWhen),
        },
      ];
  }
  return groups.filter((g) => g.todos.length > 0);
}
