import { z } from 'zod';

const booleanString = z
  .enum(['true', 'false', '1', '0'])
  .transform((value) => value === 'true' || value === '1');

export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL fehlt'),
  /** In Produktion (HTTPS) muss das true sein, sonst sendet der Browser das Cookie zwar, aber unsicher. */
  COOKIE_SECURE: booleanString.default(false),
  SESSION_TTL_DAYS: z.coerce.number().int().min(1).max(365).default(30),
  /** Wird im Docker-Build gesetzt (Git-Commit), damit /api/health zeigt, welche Version läuft. */
  APP_VERSION: z.string().default('dev'),

  /** Google Kalender (optional). Ohne diese Werte ist die Anbindung in der App ausgeblendet. */
  GOOGLE_CLIENT_ID: z.string().min(1).optional(),
  GOOGLE_CLIENT_SECRET: z.string().min(1).optional(),
  /** z. B. https://gepurzel.app/api/integrations/google/callback */
  GOOGLE_REDIRECT_URL: z.url().optional(),
  /** 32 Byte, Base64. Verschlüsselt gespeicherte Zugangstokens. Erzeugen: openssl rand -base64 32 */
  TOKEN_ENCRYPTION_KEY: z
    .string()
    .refine(
      (v) => Buffer.from(v, 'base64').length === 32,
      'TOKEN_ENCRYPTION_KEY muss 32 Byte (Base64) lang sein',
    )
    .optional(),
  /** Zeitzone für Termine, die zu Google übertragen werden */
  APP_TIMEZONE: z.string().default('Europe/Berlin'),

  /** KI (optional). Ohne Schlüssel antwortet die KI-Leiste mit einem Hinweis. Nur zur Laufzeit. */
  OPENAI_API_KEY: z.string().min(1).optional(),
  /** Modell für den Assistenten, jederzeit austauschbar (siehe docs/KI.md) */
  OPENAI_MODEL: z.string().min(1).default('gpt-6-luna'),
  /** Optional: none | low | medium | high … – nur setzen, wenn das Modell es unterstützt */
  OPENAI_REASONING_EFFORT: z
    .enum(['none', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max'])
    .optional(),
  /** Modell und Qualität für Rezeptbilder (nur auf ausdrücklichen Wunsch erzeugt) */
  OPENAI_IMAGE_MODEL: z.string().min(1).default('gpt-image-2.6-flare'),
  OPENAI_IMAGE_QUALITY: z.enum(['low', 'medium', 'high']).default('medium'),
  /** Optional: andere Adresse der OpenAI-kompatiblen API (z. B. Tests mit nachgebildetem Dienst) */
  OPENAI_BASE_URL: z.url().optional(),
});

export type Env = z.infer<typeof envSchema>;

export function parseEnv(source: NodeJS.ProcessEnv): Env {
  // Leere Werte (z. B. aus Docker Compose "${VAR:-}") gelten als nicht gesetzt
  const cleaned = Object.fromEntries(Object.entries(source).filter(([, value]) => value !== ''));
  const result = envSchema.safeParse(cleaned);
  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
      .join('\n');
    throw new Error(`Ungültige Konfiguration:\n${details}`);
  }
  const env = result.data;
  if (env.NODE_ENV === 'production' && !env.COOKIE_SECURE) {
    throw new Error('In Produktion muss COOKIE_SECURE=true gesetzt sein.');
  }
  const googleValues = [env.GOOGLE_CLIENT_ID, env.GOOGLE_CLIENT_SECRET, env.GOOGLE_REDIRECT_URL];
  if (googleValues.some(Boolean) && !googleValues.every(Boolean)) {
    throw new Error(
      'Für Google Kalender müssen GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET und GOOGLE_REDIRECT_URL gesetzt sein.',
    );
  }
  if (env.GOOGLE_CLIENT_ID && !env.TOKEN_ENCRYPTION_KEY) {
    throw new Error('Für Google Kalender muss TOKEN_ENCRYPTION_KEY gesetzt sein.');
  }
  return env;
}

export function isGoogleConfigured(env: Env): boolean {
  return Boolean(
    env.GOOGLE_CLIENT_ID &&
    env.GOOGLE_CLIENT_SECRET &&
    env.GOOGLE_REDIRECT_URL &&
    env.TOKEN_ENCRYPTION_KEY,
  );
}
