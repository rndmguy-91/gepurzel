import { z } from 'zod';
import type { CalendarEventDto } from './calendar';
import type { MealDraft } from './meal-plans';
import type { RecipeDto } from './recipes';
import type { ReminderDto } from './reminders';
import type { ShoppingItemDto, ShoppingListDto } from './shopping';
import type { TodoDto } from './todos';

/** Höchstens so viele frühere Nachrichten gehen als Gesprächsverlauf mit (für Folgefragen) */
export const AI_HISTORY_MAX = 10;
/** Längere Nachrichten gehen gekürzt in den Verlauf */
export const AI_HISTORY_CHARS = 2000;

export const aiHistoryEntrySchema = z.object({
  role: z.enum(['user', 'assistant']),
  content: z.string().trim().min(1).max(AI_HISTORY_CHARS),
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
export const aiDataKeys = [
  'todos',
  'events',
  'reminders',
  'shopping',
  'projects',
  'recipes',
  'meals',
] as const;
export type AiDataKey = (typeof aiDataKeys)[number];

/** Ausgeführte Aktion, zur Anzeige unter der Antwort */
export type AiAction = { tool: string; label: string; ok: boolean };

/** Objekte, auf die eine Antwort verweisen kann */
export const aiReferenceTypes = [
  'task',
  'event',
  'reminder',
  'shopping_list',
  'shopping_item',
  'recipe',
] as const;
export type AiReferenceType = (typeof aiReferenceTypes)[number];
export type AiReferenceKey = { type: AiReferenceType; id: string };

/**
 * Verweis auf ein Objekt, das der Assistent wirklich angelegt oder geändert hat. Entsteht nur
 * aus erfolgreichen Werkzeugen, nie aus dem Text des Modells.
 */
export type AiReference = AiReferenceKey & {
  action: 'created' | 'updated';
  /** Name zum Zeitpunkt der Aktion; gilt weiter, wenn das Objekt gelöscht wurde */
  title: string;
  /** Was genau geschah, wenn es das Objekt selbst nicht zeigt (z. B. hinzugefügte Artikel) */
  note?: string;
};

/** Aktueller Stand eines Verweises; null = gelöscht oder nicht (mehr) zugänglich */
export type AiResolvedReference = { id: string } & (
  | { type: 'task'; task: TodoDto | null }
  | { type: 'event'; event: CalendarEventDto | null }
  | {
      type: 'reminder';
      reminder: ReminderDto | null;
      /** Bezug der Erinnerung, falls sie zu einem Termin oder einer Aufgabe gehört */
      task: TodoDto | null;
      event: CalendarEventDto | null;
    }
  | { type: 'shopping_list'; list: ShoppingListDto | null }
  | { type: 'shopping_item'; item: ShoppingItemDto | null; list: ShoppingListDto | null }
  | { type: 'recipe'; recipe: RecipeDto | null }
);

/** Verweise erneut nachschlagen, z. B. nach dem Bearbeiten oder Löschen aus dem Chat heraus */
export const aiReferencesSchema = z.object({
  references: z.array(z.object({ type: z.enum(aiReferenceTypes), id: z.uuid() })).max(60),
});
export type AiReferencesInput = z.infer<typeof aiReferencesSchema>;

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
  /** Angelegte und geänderte Objekte, zum direkten Öffnen */
  references: AiReference[];
  /** ihr aktueller Stand, in derselben Reihenfolge */
  resolved: AiResolvedReference[];
  invalidate: AiDataKey[];
  /** Vorschlag für den Wochenplan; verbindlich erst, wenn die Person ihn in der App übernimmt */
  mealDraft?: MealDraft;
};
