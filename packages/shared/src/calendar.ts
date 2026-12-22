import { z } from 'zod';
import { reminderListSchema } from './reminders';
import { todoColors, type TodoColor } from './basics';

const isoDateTime = z.iso.datetime({ offset: true, message: 'Ungültiger Zeitpunkt' });

export const calendarEventInputSchema = z
  .object({
    title: z.string().trim().min(1, 'Bitte einen Titel angeben').max(200),
    notes: z.string().trim().max(2000).nullish(),
    location: z.string().trim().max(300).nullish(),
    startsAt: isoDateTime,
    endsAt: isoDateTime,
    allDay: z.boolean().default(false),
    participantIds: z.array(z.uuid()).min(1, 'Mindestens eine Person auswählen'),
    /** Termin zusätzlich im Google Kalender der anlegenden Person speichern */
    syncToGoogle: z.boolean().default(false),
    /** Farbmarkierung (z. B. Mülltonne) */
    color: z.enum(todoColors).nullish(),
    /** Erinnerungen; ersetzt alle bisherigen. Weggelassen: bleiben und wandern mit. */
    reminders: reminderListSchema.optional(),
  })
  .refine((e) => new Date(e.endsAt) >= new Date(e.startsAt), {
    message: 'Das Ende liegt vor dem Beginn',
    path: ['endsAt'],
  });
export type CalendarEventInput = z.input<typeof calendarEventInputSchema>;

export const calendarRangeSchema = z.object({ from: isoDateTime, to: isoDateTime });

export type CalendarEventDto = {
  id: string;
  title: string;
  notes: string | null;
  location: string | null;
  startsAt: string;
  endsAt: string;
  allDay: boolean;
  participantIds: string[];
  /** 'google', wenn der Termin mit einem Google Kalender verbunden ist, 'import' aus einer Datei */
  source: 'local' | 'google' | 'import';
  color: TodoColor | null;
};
