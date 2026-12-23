import type { Logger } from '@nestjs/common';
import { APIConnectionTimeoutError, APIError, APIUserAbortError } from 'openai';

/** Das Modell hat etwas geliefert, das die Prüfung nicht besteht */
export class AiOutputError extends Error {}

export const AI_TOO_MANY =
  'Das waren gerade sehr viele Anfragen. Bitte versuch es in ein paar Minuten wieder.';

/** Verständlicher Fehlertext; protokolliert wird nur der technische Status */
export function describeAiError(error: unknown, logger: Logger): string {
  if (error instanceof APIUserAbortError || error instanceof APIConnectionTimeoutError) {
    logger.warn('OpenAI: Zeitüberschreitung');
    return 'Das hat zu lange gedauert. Bitte versuch es noch einmal.';
  }
  if (error instanceof APIError) {
    logger.warn(`OpenAI: Fehler ${error.status ?? 'ohne Status'}`);
    if (error.status === 401)
      return 'Der KI-Schlüssel wird nicht akzeptiert. Bitte in der Konfiguration prüfen.';
    if (error.status === 429)
      return 'Die KI ist gerade ausgelastet oder das Kontingent ist aufgebraucht. Bitte später noch einmal.';
    return 'Die KI ist gerade nicht erreichbar. Bitte später noch einmal.';
  }
  if (error instanceof AiOutputError) {
    logger.warn('OpenAI: Antwort nicht verwendbar');
    return 'Die KI hat keine brauchbare Antwort geliefert. Bitte versuch es noch einmal.';
  }
  logger.error('KI-Anfrage fehlgeschlagen', error instanceof Error ? error.stack : undefined);
  return 'Da ist etwas schiefgelaufen. Bitte versuch es noch einmal.';
}
