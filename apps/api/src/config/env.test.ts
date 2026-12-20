import { describe, expect, it } from 'vitest';
import { parseEnv } from './env';

describe('parseEnv', () => {
  it('setzt sinnvolle Standardwerte', () => {
    const env = parseEnv({ DATABASE_URL: 'postgresql://localhost/test' });
    expect(env.PORT).toBe(3000);
    expect(env.COOKIE_SECURE).toBe(false);
    expect(env.SESSION_TTL_DAYS).toBe(30);
  });

  it('verlangt DATABASE_URL', () => {
    expect(() => parseEnv({})).toThrow(/DATABASE_URL/);
  });

  it('verlangt sichere Cookies in Produktion', () => {
    expect(() =>
      parseEnv({
        NODE_ENV: 'production',
        DATABASE_URL: 'postgresql://db/x',
        COOKIE_SECURE: 'false',
      }),
    ).toThrow(/COOKIE_SECURE/);
  });
});

describe('optionale Integrationen', () => {
  const base = { DATABASE_URL: 'postgresql://x' };

  it('behandelt leere Werte wie nicht gesetzt', () => {
    expect(() => parseEnv({ ...base, GOOGLE_CLIENT_ID: '', OPENAI_API_KEY: '' })).not.toThrow();
  });

  it('verlangt für Google alle Werte und einen Schlüssel', () => {
    expect(() => parseEnv({ ...base, GOOGLE_CLIENT_ID: 'id' })).toThrow('GOOGLE_CLIENT_SECRET');
    expect(() =>
      parseEnv({
        ...base,
        GOOGLE_CLIENT_ID: 'id',
        GOOGLE_CLIENT_SECRET: 'secret',
        GOOGLE_REDIRECT_URL: 'https://gepurzel.app/api/integrations/google/callback',
      }),
    ).toThrow('TOKEN_ENCRYPTION_KEY');
  });
});
