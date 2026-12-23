import { z } from 'zod';

/** Schlüsselwörter, die im strict-Modus Probleme machen; der Server prüft sie trotzdem mit Zod */
const UNSUPPORTED_KEYS = new Set(['$schema', 'minLength', 'maxLength', 'pattern', 'format']);

function clean(node: unknown): unknown {
  if (Array.isArray(node)) return node.map(clean);
  if (!node || typeof node !== 'object') return node;
  return Object.fromEntries(
    Object.entries(node)
      .filter(([key]) => !UNSUPPORTED_KEYS.has(key))
      .map(([key, value]) => [key, clean(value)]),
  );
}

/** Zod-Objekt → JSON-Schema für OpenAI „strict“ (Werkzeuge und feste Antwortformate) */
export const toStrictSchema = (schema: z.ZodObject): Record<string, unknown> =>
  clean(z.toJSONSchema(schema, { target: 'draft-7' })) as Record<string, unknown>;
