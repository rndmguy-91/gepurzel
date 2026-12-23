import type { z } from 'zod';
import type { AiDataKey, AiReference, MealDraft, Member, Role } from '@gepurzel/shared';

/**
 * Wer ein Werkzeug ausführt. Haushalt und Person kommen immer aus der Sitzung, nie vom
 * Modell: die KI kann so nur auf den eigenen Haushalt zugreifen.
 */
export type ToolContext = {
  householdId: string;
  userId: string;
  role: Role;
  members: Member[];
  timeZone: string;
  now: Date;
};

/**
 * Ergebnis eines Werkzeugs: `data` geht ans Modell, `label` als Aktion in die App.
 * `references`: die angelegten bzw. geänderten Objekte – jedes schreibende Werkzeug nennt sie,
 * die App verlinkt sie unter der Antwort.
 */
export type ToolResult = {
  data: unknown;
  label?: string;
  references?: AiReference[];
  /** Wochenplanentwurf für die App; der Server speichert ihn nicht */
  mealDraft?: MealDraft;
};

/**
 * Ein Werkzeug des Assistenten. Fachlich formuliert (eine Benutzeraktion), nicht technisch.
 * Die Parameter sind ein Zod-Objekt: daraus entsteht das JSON-Schema für das Modell (strict),
 * und damit prüft der Server jeden Aufruf, bevor `execute` läuft.
 */
export interface AiTool<P extends z.ZodObject = z.ZodObject> {
  /** Eindeutig, snake_case, z. B. create_task */
  name: string;
  /** Wofür und wann das Modell das Werkzeug nutzt */
  description: string;
  parameters: P;
  /** read: liest nur · write: ändert Daten (wird protokolliert, Wiederholungen abgefangen) */
  kind: 'read' | 'write';
  /** Mindestrolle im Haushalt; Standard: jedes Mitglied */
  minRole?: Role;
  /** Diese Daten muss die App nach einer erfolgreichen Ausführung neu laden */
  affects: AiDataKey[];
  execute(params: z.output<P>, ctx: ToolContext): Promise<ToolResult>;
}

/** Hilft TypeScript, die Parameter des Werkzeugs abzuleiten */
export function defineTool<P extends z.ZodObject>(tool: AiTool<P>): AiTool<P> {
  return tool;
}

/** Eine Gruppe von Werkzeugen eines Fachbereichs (ein Nest-Provider je Bereich) */
export interface ToolSet {
  tools(): AiTool[];
}

/**
 * Fachlicher Fehler, den das Modell lesen und weitergeben soll (z. B. „Wen meinst du mit
 * Sam?“). Andere Fehler werden nicht im Wortlaut ans Modell gegeben.
 */
export class ToolError extends Error {}
