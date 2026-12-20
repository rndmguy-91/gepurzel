import { z } from 'zod';

export const aiChatInputSchema = z.object({
  message: z.string().trim().min(1, 'Bitte etwas eingeben').max(4000),
  /** Bereich, aus dem gefragt wird (home, kalender, todos, essen) */
  context: z.string().max(40).optional(),
  imageCount: z.number().int().min(0).max(10).default(0),
});
export type AiChatInput = z.input<typeof aiChatInputSchema>;

export type AiChatReply = {
  reply: string;
  /** false, solange kein KI-Anbieter eingerichtet ist */
  available: boolean;
};
