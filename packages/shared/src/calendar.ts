import { z } from 'zod';
import { reminderListSchema, type ReminderDto } from './reminders';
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

/** Höchstzahl Termine in einem Eintrag */
export const MAX_ENTRY_EVENTS = 20;

/**
 * Ein Eintrag mit einem oder mehreren Terminen ohne Aufgabe. Titel, Notiz und Personen gelten
 * für alle; Zeit, Ort und Erinnerungen hat jeder Termin für sich. Die Liste ist vollständig:
 * bestehende Termine des Eintrags, die fehlen, werden entfernt.
 */
export const eventEntrySchema = z.object({
  /** Irgendein Termin des bestehenden Eintrags; weggelassen = neuer Eintrag */
  id: z.uuid().optional(),
  title: z.string().trim().min(1, 'Bitte einen Titel angeben').max(200),
  notes: z.string().trim().max(2000).nullish(),
  participantIds: z.array(z.uuid()).min(1, 'Mindestens eine Person auswählen'),
  events: z
    .array(
      z
        .object({
          id: z.uuid().optional(),
          location: z.string().trim().max(300).nullish(),
          startsAt: isoDateTime,
          endsAt: isoDateTime,
          allDay: z.boolean().default(false),
          reminders: reminderListSchema.default([]),
        })
        .refine((e) => new Date(e.endsAt) >= new Date(e.startsAt), {
          message: 'Das Ende liegt vor dem Beginn',
          path: ['endsAt'],
        }),
    )
    .min(1, 'Mindestens ein Termin')
    .max(MAX_ENTRY_EVENTS, `Höchstens ${MAX_ENTRY_EVENTS} Termine`),
});
export type EventEntryInput = z.input<typeof eventEntrySchema>;

/** Alle Termine eines Eintrags mit ihren Erinnerungen, für den Dialog */
export type EventEntryDto = { events: CalendarEventDto[]; reminders: ReminderDto[] };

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
  /** Gemeinsamer Eintrag mit mehreren Terminen; null = einzelner Termin */
  groupId: string | null;
};
