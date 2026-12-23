import { useState, type FormEvent } from 'react';
import { ArrowCounterClockwiseIcon, CheckIcon, XIcon } from '@phosphor-icons/react';
import { projectInputSchema, type ProjectColor, type ProjectDto } from '@gepurzel/shared';
import { ColorSwatches } from '../components/ColorSwatches';
import { DateInput } from '../components/DateInput';
import { FormError } from '../components/FormError';
import { ActionRow, FormGroup, FormRow, ListGroup } from '../components/List';
import { PeopleOptions } from '../components/PeopleOptions';
import { EntryHeader, Sheet } from '../components/Sheet';
import { NoteInput, TitleInput } from '../components/TitleInput';
import { useDeleteProject, useMembers, useSaveProject } from '../data/hooks';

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
    <Sheet title={project ? 'Projekt' : 'Neues Projekt'} open={open} onClose={onClose} ownHeader>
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
    <form onSubmit={onSubmit} noValidate autoComplete="off">
      <EntryHeader
        title={project ? 'Projekt' : 'Neues Projekt'}
        saveLabel={project ? 'Speichern' : 'Projekt anlegen'}
        disabled={save.isPending}
        onClose={onDone}
      />
      <ListGroup even>
        <TitleInput
          label="Name"
          placeholder="Name des Projekts"
          value={name}
          onChange={setName}
          autoFocus={!project}
          maxLength={120}
        />
        <NoteInput
          label="Beschreibung"
          placeholder="Beschreibung hinzufügen"
          value={description}
          onChange={setDescription}
        />
        <FormRow label="Ziel bis">
          <DateInput label="Ziel bis" value={targetDate} onChange={setTargetDate} />
          {targetDate && (
            <button
              type="button"
              className="icon-button compact"
              aria-label="Zieldatum entfernen"
              onClick={() => setTargetDate('')}
            >
              <XIcon className="icon-sm" aria-hidden />
            </button>
          )}
        </FormRow>
      </ListGroup>

      <FormGroup label="Wer ist dabei?">
        <PeopleOptions
          label="Wer ist dabei?"
          members={members.data}
          value={memberIds}
          onChange={setMemberIds}
        />
      </FormGroup>

      <FormGroup label="Farbe">
        <div className="card">
          <ColorSwatches value={color} onChange={setColor} labels={COLOR_LABELS} />
        </div>
      </FormGroup>

      <FormError error={validationError ?? save.error ?? remove.error} />
      {project && (
        <>
          <ListGroup>
            <ActionRow
              icon={project.archived ? ArrowCounterClockwiseIcon : CheckIcon}
              disabled={save.isPending}
              onClick={() =>
                save.mutate(
                  { id: project.id, input: { archived: !project.archived } },
                  { onSuccess: onDone },
                )
              }
            >
              {project.archived ? 'Wieder aufnehmen' : 'Als abgeschlossen markieren'}
            </ActionRow>
          </ListGroup>
          {/* Löschen nimmt nur das Projekt weg; seine Aufgaben bleiben ohne Projekt erhalten */}
          <ListGroup>
            <ActionRow
              centered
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
              {confirmDelete ? 'Wirklich löschen? Aufgaben bleiben erhalten' : 'Löschen'}
            </ActionRow>
          </ListGroup>
        </>
      )}
    </form>
  );
}
