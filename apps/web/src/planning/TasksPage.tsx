import { useState } from 'react';
import { ListChecksIcon } from '@phosphor-icons/react';
import { useSearchParams } from 'react-router';
import { localIsoDate, type Me, type TodoDto } from '@gepurzel/shared';
import { EmptyState } from '../components/EmptyState';
import { ListGroup } from '../components/List';
import { Section } from '../components/Section';
import { useMembers, useProjects, useTodos } from '../data/hooks';
import { useNow } from '../lib/useNow';
import { groupTasks, TASK_FILTERS, type TaskFilter } from '../todos/filters';
import { QuickAdd } from '../todos/QuickAdd';
import { TodoRow } from '../todos/TodoRow';
import { TodoSheet } from '../todos/TodoSheet';
import { useCreateDefaults, usePlanning } from './PlanningPage';

/**
 * Planung › Aufgaben: alle Aufgaben, ob eingeplant oder nicht. Oben die Ansichten als Chips
 * (Offen, Meine, Heute … Nach Projekt), unten fest die Leiste zum schnellen Anlegen.
 */
export function TasksPage({ me }: { me: Me }) {
  const { toolbar } = usePlanning();
  // Aus der Aufgabenübersicht: neuer Eintrag zunächst ohne Datum
  useCreateDefaults(() => undefined);
  const [params, setParams] = useSearchParams();
  const filter = (TASK_FILTERS.find((f) => f.value === params.get('ansicht'))?.value ??
    'offen') as TaskFilter;
  const todos = useTodos();
  const members = useMembers();
  const projects = useProjects();
  // jede Minute neu: nach Mitternacht ordnen sich die Gruppen neu
  const today = localIsoDate(useNow());
  const [sheet, setSheet] = useState<TodoDto | null>(null);
  const groups = groupTasks(todos.data ?? [], filter, {
    today,
    meId: me.user.id,
    projects: projects.data ?? [],
  });

  return (
    <main className="page has-composer">
      {toolbar}

      <nav className="chip-nav" aria-label="Ansicht der Aufgaben">
        {TASK_FILTERS.map((f) => (
          <button
            key={f.value}
            type="button"
            className={f.value === filter ? 'chip selected' : 'chip'}
            aria-pressed={f.value === filter}
            onClick={() =>
              setParams(f.value === 'offen' ? {} : { ansicht: f.value }, { replace: true })
            }
          >
            {f.label}
          </button>
        ))}
      </nav>

      {todos.isSuccess && groups.length === 0 && (
        <EmptyState icon={ListChecksIcon} title="Hier ist nichts offen">
          {filter === 'offen'
            ? 'Tippe unten einfach los, um eure erste Aufgabe anzulegen.'
            : 'In dieser Ansicht gibt es gerade keine Aufgaben.'}
        </EmptyState>
      )}

      {groups.map((group) => (
        <Section key={group.title} title={group.title}>
          <ListGroup as="ul">
            {group.todos.map((todo) => (
              <li key={todo.id}>
                <TodoRow todo={todo} members={members.data} onOpen={setSheet} />
              </li>
            ))}
          </ListGroup>
        </Section>
      ))}

      <QuickAdd />
      <TodoSheet open={sheet !== null} todo={sheet} onClose={() => setSheet(null)} />
    </main>
  );
}
