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

/**
 * Ein einzelnes Emoji (auch mit Hautfarbe, Varianten oder zusammengesetzt wie 👩‍🍳),
 * keine Buchstaben oder Zahlen.
 */
export const emojiSchema = z
  .string()
  .trim()
  .max(16, 'Bitte nur ein Emoji wählen')
  .regex(
    /^\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier}|\u200D\p{Extended_Pictographic}\uFE0F?)*$/u,
    'Bitte nur ein Emoji wählen',
  );

/** Primärfarbe als #rrggbb (Kleinbuchstaben) */
export const accentColorSchema = z
  .string()
  .trim()
  .regex(/^#[0-9a-fA-F]{6}$/, 'Bitte eine Farbe wählen')
  .transform((v) => v.toLowerCase());

export const userSchema = z.object({
  id: z.string(),
  email: z.string(),
  displayName: z.string(),
  /** selbst gewähltes Emoji für den Avatar, sonst null (dann Initialen) */
  emoji: z.string().nullable(),
  /** selbst gewählte Primärfarbe (#rrggbb), sonst null (dann der Standard) */
  accentColor: z.string().nullable(),
});

/**
 * Eigenes Profil ändern (PATCH /api/auth/me): nur übergebene Felder ändern sich.
 * `emoji: null` entfernt das Emoji wieder, `accentColor: null` setzt die Farbe auf den Standard zurück.
 */
export const updateProfileSchema = z.object({
  displayName: displayNameSchema.optional(),
  email: emailSchema.optional(),
  emoji: emojiSchema.nullable().optional(),
  accentColor: accentColorSchema.nullable().optional(),
});
export type UpdateProfileInput = z.input<typeof updateProfileSchema>;

/** Eigenes Passwort ändern: das bisherige muss stimmen */
export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Bitte das bisherige Passwort eingeben'),
  newPassword: passwordSchema,
});
export type ChangePasswordInput = z.input<typeof changePasswordSchema>;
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
