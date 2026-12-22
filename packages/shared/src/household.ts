import { z } from 'zod';
import { displayNameSchema, emailSchema, passwordSchema, roleSchema } from './auth';

/**
 * Person zum Haushalt hinzufügen (nur OWNER).
 * - Gibt es zur E-Mail schon ein Konto (z. B. aus einem anderen Haushalt), wird dieses
 *   Konto hinzugefügt; Name und Passwort bleiben dann, wie sie sind.
 * - Sonst entsteht ein neues Konto; das Startpasswort wird persönlich weitergegeben.
 */
export const createMemberSchema = z.object({
  displayName: displayNameSchema,
  email: emailSchema,
  /** nur für neue Konten nötig */
  password: z.preprocess((v) => (v === '' ? undefined : v), passwordSchema.optional()),
  role: roleSchema.default('MEMBER'),
});
export type CreateMemberInput = z.input<typeof createMemberSchema>;

export const memberSchema = z.object({
  id: z.string(),
  email: z.string(),
  displayName: z.string(),
  emoji: z.string().nullable(),
  role: roleSchema,
});
export type Member = z.infer<typeof memberSchema>;

/** Neuen Haushalt anlegen; wer ihn anlegt, wird OWNER und wechselt direkt hinein. */
export const createHouseholdSchema = z.object({
  name: z.string().trim().min(1, 'Bitte einen Namen für den Haushalt angeben').max(80),
});
export type CreateHouseholdInput = z.input<typeof createHouseholdSchema>;

/** In einen anderen eigenen Haushalt wechseln (gilt für die aktuelle Sitzung). */
export const switchHouseholdSchema = z.object({
  householdId: z.uuid('Unbekannter Haushalt'),
});
export type SwitchHouseholdInput = z.input<typeof switchHouseholdSchema>;
