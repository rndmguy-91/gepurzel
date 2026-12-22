import { useState } from 'react';
import {
  CaretRightIcon,
  FolderSimplePlusIcon,
  FoldersIcon,
  PencilSimpleIcon,
} from '@phosphor-icons/react';
import { Link, Navigate, useNavigate, useParams } from 'react-router';
import { projectProgressLabel, type ProjectDto, type TodoDto } from '@gepurzel/shared';
import { AvatarStack } from '../components/Avatar';
import { EmptyState } from '../components/EmptyState';
import { useMembers, useProjects, useProjectTodos } from '../data/hooks';
import { formatShortDate, fromIsoDate } from '../lib/dates';
import { QuickAdd } from '../todos/QuickAdd';
import { TodoRow } from '../todos/TodoRow';
import { TodoSheet } from '../todos/TodoSheet';
import { useCreateDefaults, usePlanning } from './PlanningPage';
import { ProjectSheet } from './ProjectSheet';

/** Fortschrittsbalken mit „4 von 7 erledigt“ */
function Progress({ project }: { project: ProjectDto }) {
  const ratio = project.taskCount ? project.doneCount / project.taskCount : 0;
  return (
    <span className="project-progress">
      <span
        className="progress-bar"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={project.taskCount}
        aria-valuenow={project.doneCount}
        aria-label="Fortschritt"
      >
        <span style={{ width: `${Math.round(ratio * 100)}%` }} />
      </span>
      <small>{projectProgressLabel(project)}</small>
    </span>
  );
}

function ProjectRow({ project }: { project: ProjectDto }) {
  const members = useMembers();
  return (
    <Link to={project.id} className="list-row project-row">
      <span className="color-dot" data-color={project.color ?? 'none'} aria-hidden />
      <span className="project-row-text">
        <strong>{project.name}</strong>
        <Progress project={project} />
        {project.targetDate && (
          <small>Ziel {formatShortDate.format(fromIsoDate(project.targetDate))}</small>
        )}
      </span>
      <AvatarStack personIds={project.memberIds} members={members.data} />
      <CaretRightIcon className="icon-sm" aria-hidden />
    </Link>
  );
}

/** Planung › Projekte: alle Projekte mit Fortschritt; abgeschlossene darunter */
export function ProjectsPage() {
  const { toolbar } = usePlanning();
  useCreateDefaults(() => undefined);
  const projects = useProjects();
  const navigate = useNavigate();
  const [creating, setCreating] = useState(false);
  const active = projects.data?.filter((p) => !p.archived) ?? [];
  const archived = projects.data?.filter((p) => p.archived) ?? [];

  return (
    <main className="page">
      {toolbar}

      {projects.isSuccess && active.length === 0 && (
        <EmptyState icon={FoldersIcon} title="Noch keine Projekte">
          Projekte bündeln zusammengehörige Aufgaben, z. B. „Garten gestalten“ oder „Urlaub planen“.
        </EmptyState>
      )}

      {active.length > 0 && (
        <ul className="list">
          {active.map((p) => (
            <li key={p.id}>
              <ProjectRow project={p} />
            </li>
          ))}
        </ul>
      )}

      <button type="button" className="button secondary block" onClick={() => setCreating(true)}>
        <FolderSimplePlusIcon className="icon-sm" aria-hidden />
        Neues Projekt
      </button>

      {archived.length > 0 && (
        <section className="section">
          <h2 className="section-title">Abgeschlossen</h2>
          <ul className="list">
            {archived.map((p) => (
              <li key={p.id}>
                <ProjectRow project={p} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <ProjectSheet
        open={creating}
        onClose={() => setCreating(false)}
        onSaved={(p) => void navigate(p.id)}
      />
    </main>
  );
}

/** Planung › Projekte › Name: Fortschritt, Aufgaben des Projekts, schnell anlegen */
export function ProjectPage() {
  const { id } = useParams();
  const { toolbar } = usePlanning();
  // Plus im Projekt: neuer Eintrag gleich mit diesem Projekt
  useCreateDefaults(() => (id ? { projectId: id } : undefined));
  const projects = useProjects();
  const todos = useProjectTodos(id);
  const members = useMembers();
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);
  const [sheet, setSheet] = useState<TodoDto | null>(null);
  const project = projects.data?.find((p) => p.id === id);

  if (projects.isSuccess && !project) return <Navigate to="/planung/projekte" replace />;
  if (!project) return <main className="page">{toolbar}</main>;
  const open = todos.data?.filter((t) => !t.done) ?? [];
  const done = todos.data?.filter((t) => t.done) ?? [];

  return (
    <main className="page has-composer">
      {toolbar}

      <section className="card project-head">
        <div className="project-head-title">
          <span className="color-dot" data-color={project.color ?? 'none'} aria-hidden />
          <h2>{project.name}</h2>
          <button
            type="button"
            className="icon-button"
            aria-label="Projekt bearbeiten"
            onClick={() => setEditing(true)}
          >
            <PencilSimpleIcon className="icon-md" aria-hidden />
          </button>
        </div>
        {project.description && <p>{project.description}</p>}
        <Progress project={project} />
        <div className="project-head-meta">
          <AvatarStack personIds={project.memberIds} members={members.data} max={5} />
          {project.targetDate && (
            <small>Ziel {formatShortDate.format(fromIsoDate(project.targetDate))}</small>
          )}
        </div>
      </section>

      {open.length > 0 && (
        <section className="section">
          <h2 className="section-title">Offen</h2>
          <ul className="list">
            {open.map((todo) => (
              <li key={todo.id}>
                <TodoRow todo={todo} members={members.data} onOpen={setSheet} />
              </li>
            ))}
          </ul>
        </section>
      )}
      {done.length > 0 && (
        <section className="section">
          <h2 className="section-title">Erledigt</h2>
          <ul className="list">
            {done.map((todo) => (
              <li key={todo.id}>
                <TodoRow todo={todo} members={members.data} onOpen={setSheet} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <QuickAdd defaults={{ projectId: project.id }} placeholder="Aufgabe im Projekt …" />
      <TodoSheet open={sheet !== null} todo={sheet} onClose={() => setSheet(null)} />
      <ProjectSheet
        open={editing}
        project={project}
        onClose={() => setEditing(false)}
        onDeleted={() => void navigate('/planung/projekte', { replace: true })}
      />
    </main>
  );
}
