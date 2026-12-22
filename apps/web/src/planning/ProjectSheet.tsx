import { useState, type FormEvent } from 'react';
import {
  projectColors,
  projectInputSchema,
  type ProjectColor,
  type ProjectDto,
} from '@gepurzel/shared';
import { Avatar } from '../components/Avatar';
import { FormError } from '../components/FormError';
import { Sheet } from '../components/Sheet';
import { useDeleteProject, useMembers, useSaveProject } from '../data/hooks';
import { plainLabel } from '../lib/noAutofill';

const COLOR_LABELS: Record<ProjectColor, string> = {
  black: 'Schwarz',
  green: 'Grün',
  blue: 'Blau',
  yellow: 'Gelb',
  red: 'Rot',
  brown: 'Braun',
};

/** Projekt anlegen oder bearbeiten. Nur der Name ist Pflicht. */
export function ProjectSheet({
  open,
  project,
  onClose,
  onSaved,
  onDeleted,
}: {
  open: boolean;
  project?: ProjectDto | null;
  onClose: () => void;
  onSaved?: (project: ProjectDto) => void;
  onDeleted?: () => void;
}) {
  return (
    <Sheet title={project ? 'Projekt' : 'Neues Projekt'} open={open} onClose={onClose}>
      {open && (
        <ProjectForm
          key={project?.id ?? 'neu'}
          project={project ?? null}
          onDone={onClose}
          onSaved={onSaved}
          onDeleted={onDeleted}
        />
      )}
    </Sheet>
  );
}

function ProjectForm({
  project,
  onDone,
  onSaved,
  onDeleted,
}: {
  project: ProjectDto | null;
  onDone: () => void;
  onSaved?: (project: ProjectDto) => void;
  onDeleted?: () => void;
}) {
  const members = useMembers();
  const save = useSaveProject();
  const remove = useDeleteProject();
  const [name, setName] = useState(project?.name ?? '');
  const [description, setDescription] = useState(project?.description ?? '');
  const [color, setColor] = useState<ProjectColor | null>(project?.color ?? null);
  const [memberIds, setMemberIds] = useState<string[]>(project?.memberIds ?? []);
  const [targetDate, setTargetDate] = useState(project?.targetDate ?? '');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [validationError, setValidationError] = useState<Error | null>(null);

  const toggleMember = (id: string) =>
    setMemberIds((ids) => (ids.includes(id) ? ids.filter((i) => i !== id) : [...ids, id]));

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const parsed = projectInputSchema.safeParse({
      name,
      description: description || null,
      color,
      memberIds,
      targetDate: targetDate || null,
    });
    if (!parsed.success) {
      setValidationError(new Error(parsed.error.issues[0]?.message));
      return;
    }
    setValidationError(null);
    save.mutate(
      { id: project?.id, input: parsed.data },
      {
        onSuccess: (saved) => {
          onSaved?.(saved);
          onDone();
        },
      },
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate autoComplete="off" className="todo-form">
      <label className="field">
        <span>{plainLabel('Name')}</span>
        <input
          autoComplete="off"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="z. B. Garten gestalten"
          data-autofocus={!project || undefined}
          maxLength={120}
          required
        />
      </label>

      <label className="field">
        <span>{plainLabel('Beschreibung')}</span>
        <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} />
      </label>

      <div className="field">
        <span>Wer ist dabei?</span>
        <div className="chips" role="group" aria-label="Beteiligte Personen">
          <button
            type="button"
            className={memberIds.length === 0 ? 'chip selected' : 'chip'}
            aria-pressed={memberIds.length === 0}
            onClick={() => setMemberIds([])}
          >
            Alle
          </button>
          {members.data?.map((m) => (
            <button
              key={m.id}
              type="button"
              className={memberIds.includes(m.id) ? 'chip selected' : 'chip'}
              aria-pressed={memberIds.includes(m.id)}
              onClick={() => toggleMember(m.id)}
            >
              <Avatar name={m.displayName} emoji={m.emoji} size="xs" />
              {m.displayName}
            </button>
          ))}
        </div>
      </div>

      <label className="field">
        <span>Ziel bis</span>
        <input type="date" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} />
      </label>

      <div className="field">
        <span>Farbe</span>
        <div className="swatches" role="radiogroup" aria-label="Farbe">
          <button
            type="button"
            role="radio"
            aria-checked={color === null}
            aria-label="Keine Farbe"
            className="swatch"
            data-color="none"
            onClick={() => setColor(null)}
          />
          {projectColors.map((c) => (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={color === c}
              aria-label={COLOR_LABELS[c]}
              title={COLOR_LABELS[c]}
              className="swatch"
              data-color={c}
              onClick={() => setColor(c)}
            />
          ))}
        </div>
      </div>

      <FormError error={validationError ?? save.error ?? remove.error} />
      <button className="button block" type="submit" disabled={save.isPending}>
        {project ? 'Speichern' : 'Projekt anlegen'}
      </button>
      {project && (
        <>
          <button
            className="button secondary block"
            type="button"
            disabled={save.isPending}
            onClick={() =>
              save.mutate(
                { id: project.id, input: { archived: !project.archived } },
                { onSuccess: onDone },
              )
            }
          >
            {project.archived ? 'Wieder aufnehmen' : 'Als abgeschlossen markieren'}
          </button>
          {/* Löschen nimmt nur das Projekt weg; seine Aufgaben bleiben ohne Projekt erhalten */}
          <button
            className={confirmDelete ? 'button danger block' : 'button secondary block'}
            type="button"
            disabled={remove.isPending}
            onClick={() =>
              confirmDelete
                ? remove.mutate(project.id, {
                    onSuccess: () => {
                      onDeleted?.();
                      onDone();
                    },
                  })
                : setConfirmDelete(true)
            }
          >
            {confirmDelete ? 'Wirklich löschen? Aufgaben bleiben erhalten' : 'Projekt löschen'}
          </button>
        </>
      )}
    </form>
  );
}
