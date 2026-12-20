import { z } from 'zod';
import { displayNameSchema, emailSchema, passwordSchema, roleSchema } from './auth';

/** Ein neues Haushaltsmitglied anlegen (nur OWNER). Das Startpasswort wird persönlich weitergegeben. */
export const createMemberSchema = z.object({
  displayName: displayNameSchema,
  email: emailSchema,
  password: passwordSchema,
  role: roleSchema.default('MEMBER'),
});
export type CreateMemberInput = z.input<typeof createMemberSchema>;

export const memberSchema = z.object({
  id: z.string(),
  email: z.string(),
  displayName: z.string(),
  role: roleSchema,
});
export type Member = z.infer<typeof memberSchema>;
