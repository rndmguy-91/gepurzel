import { describe, expect, it } from 'vitest';
import { loginSchema, setupSchema } from './auth';

describe('setupSchema', () => {
  it('normalisiert die E-Mail-Adresse', () => {
    const result = setupSchema.parse({
      householdName: 'Bärenhöhle',
      displayName: 'Alex',
      email: '  Test@Example.DE ',
      password: 'sehr-geheim-123',
    });
    expect(result.email).toBe('test@example.de');
  });

  it('lehnt zu kurze Passwörter ab', () => {
    const result = setupSchema.safeParse({
      householdName: 'Bärenhöhle',
      displayName: 'Alex',
      email: 'test@example.de',
      password: 'kurz',
    });
    expect(result.success).toBe(false);
  });
});

describe('loginSchema', () => {
  it('verlangt ein Passwort', () => {
    expect(loginSchema.safeParse({ email: 'a@b.de', password: '' }).success).toBe(false);
  });
});
