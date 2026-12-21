import { z } from 'zod';

/** Erst Leerzeichen entfernen und kleinschreiben, dann das Format prüfen. */
export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email('Bitte eine gültige E-Mail-Adresse angeben'));

export const passwordSchema = z
  .string()
  .min(10, 'Das Passwort muss mindestens 10 Zeichen haben')
  .max(200, 'Das Passwort ist zu lang');

export const displayNameSchema = z
  .string()
  .trim()
  .min(1, 'Bitte einen Namen angeben')
  .max(60, 'Der Name ist zu lang');

/** Anmeldung mit E-Mail und Passwort. */
export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Bitte das Passwort eingeben'),
});
export type LoginInput = z.infer<typeof loginSchema>;

/** Ersteinrichtung: legt das erste Konto und den Haushalt an. Nur möglich, solange es keine Benutzer gibt. */
export const setupSchema = z.object({
  householdName: z.string().trim().min(1, 'Bitte einen Namen für den Haushalt angeben').max(80),
  displayName: displayNameSchema,
  email: emailSchema,
  password: passwordSchema,
});
export type SetupInput = z.infer<typeof setupSchema>;

export const roleSchema = z.enum(['OWNER', 'MEMBER']);
export type Role = z.infer<typeof roleSchema>;

export const userSchema = z.object({
  id: z.string(),
  email: z.string(),
  displayName: z.string(),
});
export type User = z.infer<typeof userSchema>;

export const householdRefSchema = z.object({
  id: z.string(),
  name: z.string(),
  /** eigene Rolle in diesem Haushalt */
  role: roleSchema,
});
export type HouseholdRef = z.infer<typeof householdRefSchema>;

/** Antwort von GET /api/auth/me */
export const meSchema = z.object({
  user: userSchema,
  /** gerade gewählter Haushalt; alle Daten der App beziehen sich auf ihn */
  household: householdRefSchema,
  /** alle Haushalte, zu denen die Person gehört (zum Wechseln in den Einstellungen) */
  households: z.array(householdRefSchema),
});
export type Me = z.infer<typeof meSchema>;

/** Antwort von GET /api/auth/status */
export const authStatusSchema = z.object({
  setupRequired: z.boolean(),
});
export type AuthStatus = z.infer<typeof authStatusSchema>;
