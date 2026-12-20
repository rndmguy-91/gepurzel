import { z } from 'zod';

/** Farben für Markierungen, z. B. Mülltonnen. Die Anzeige kommt aus den Design-Tokens. */
export const todoColors = ['yellow', 'green', 'brown', 'blue', 'black', 'red'] as const;
export type TodoColor = (typeof todoColors)[number];

export const todoColorLabels: Record<TodoColor, string> = {
  yellow: 'Gelb (Gelbe Tonne)',
  green: 'Grün (Papier/Glas)',
  brown: 'Braun (Bio)',
  blue: 'Blau (Papier)',
  black: 'Schwarz (Restmüll)',
  red: 'Rot (Wichtig)',
};

const isoDate = z.iso.date({ message: 'Ungültiges Datum' });

const todoFields = {
  title: z.string().trim().min(1, 'Bitte einen Titel angeben').max(200),
  notes: z.string().trim().max(2000).nullish(),
  dueDate: isoDate.nullish(),
  assigneeId: z.uuid().nullish(),
  kind: z.enum(['TASK', 'REMINDER']),
  color: z.enum(todoColors).nullish(),
  eventId: z.uuid().nullish(),
};

export const todoInputSchema = z.object({ ...todoFields, kind: todoFields.kind.default('TASK') });
export type TodoInput = z.input<typeof todoInputSchema>;

/** Teiländerung: nur übergebene Felder ändern sich (keine Standardwerte!). */
export const todoUpdateSchema = z
  .object(todoFields)
  .partial()
  .extend({ done: z.boolean().optional() });
export type TodoUpdate = z.input<typeof todoUpdateSchema>;

export type TodoDto = {
  id: string;
  title: string;
  notes: string | null;
  /** YYYY-MM-DD oder null */
  dueDate: string | null;
  assigneeId: string | null;
  kind: 'TASK' | 'REMINDER';
  color: TodoColor | null;
  source: 'MANUAL' | 'AI' | 'EXTERNAL';
  eventId: string | null;
  done: boolean;
  doneAt: string | null;
  createdAt: string;
};

/** Vorschlag für den Tag. Kommt heute aus offenen To-dos, später von der KI. */
export type TodoSuggestion = { todo: TodoDto; reason: string };
