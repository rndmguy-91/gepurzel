import { z } from 'zod';

/** Projektfarben: dieselben Markierungsfarben wie bei Erinnerungen (--color-tag-*) */
export const projectColors = ['black', 'green', 'blue', 'yellow', 'red', 'brown'] as const;
export type ProjectColor = (typeof projectColors)[number];

const projectFields = {
  name: z.string().trim().min(1, 'Bitte einen Namen angeben').max(120),
  description: z.string().trim().max(2000).nullish(),
  color: z.enum(projectColors).nullish(),
  /** Beteiligte Personen; leer = alle im Haushalt */
  memberIds: z.array(z.uuid()).max(20),
  /** Ziel- oder Abschlussdatum, YYYY-MM-DD */
  targetDate: z.iso.date({ message: 'Ungültiges Datum' }).nullish(),
};

/** Neues Projekt: nur der Name ist Pflicht */
export const projectInputSchema = z.object({
  ...projectFields,
  memberIds: projectFields.memberIds.default([]),
});
export type ProjectInput = z.input<typeof projectInputSchema>;

/** Teiländerung; `archived` schließt ein Projekt ab bzw. öffnet es wieder */
export const projectUpdateSchema = z
  .object(projectFields)
  .partial()
  .extend({ archived: z.boolean().optional() });
export type ProjectUpdate = z.input<typeof projectUpdateSchema>;

export type ProjectDto = {
  id: string;
  name: string;
  description: string | null;
  color: ProjectColor | null;
  memberIds: string[];
  targetDate: string | null;
  archived: boolean;
  /** Fortschritt aus den zugeordneten Aufgaben */
  taskCount: number;
  doneCount: number;
  createdAt: string;
};

/** „4 von 7 erledigt“ */
export function projectProgressLabel(project: Pick<ProjectDto, 'taskCount' | 'doneCount'>) {
  return project.taskCount === 0
    ? 'Noch keine Aufgaben'
    : `${project.doneCount} von ${project.taskCount} erledigt`;
}
