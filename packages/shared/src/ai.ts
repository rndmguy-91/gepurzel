import { z } from 'zod';

/** Höchstens so viele frühere Nachrichten gehen als Gesprächsverlauf mit (für Folgefragen) */
export const AI_HISTORY_MAX = 10;

export const aiHistoryEntrySchema = z.object({
  role: z.enum(['user', 'assistant']),
  content: z.string().trim().min(1).max(2000),
});
export type AiHistoryEntry = z.infer<typeof aiHistoryEntrySchema>;

export const aiChatInputSchema = z.object({
  message: z.string().trim().min(1, 'Bitte etwas eingeben').max(2000, 'Die Nachricht ist zu lang'),
  /** Bereich, aus dem gefragt wird (home, planung, haushalt …) */
  context: z.string().max(40).optional(),
  imageCount: z.number().int().min(0).max(10).default(0),
  /** Bisheriges Gespräch, älteste zuerst. Der Server speichert keinen Verlauf. */
  history: z.array(aiHistoryEntrySchema).max(AI_HISTORY_MAX).default([]),
});
export type AiChatInput = z.input<typeof aiChatInputSchema>;

/** Daten, die nach einer KI-Aktion in der App neu geladen werden müssen */
export const aiDataKeys = ['todos', 'events', 'reminders', 'shopping', 'projects'] as const;
export type AiDataKey = (typeof aiDataKeys)[number];

/** Ausgeführte Aktion, zur Anzeige unter der Antwort */
export type AiAction = { tool: string; label: string; ok: boolean };

export type AiChatReply = {
  reply: string;
  /** false, solange kein KI-Anbieter eingerichtet ist */
  available: boolean;
  /**
   * answer: Auskunft · done: Aktion ausgeführt · question: Rückfrage · error: Fehler ·
   * unavailable: KI nicht eingerichtet
   */
  status: 'answer' | 'done' | 'question' | 'error' | 'unavailable';
  actions: AiAction[];
  invalidate: AiDataKey[];
};
