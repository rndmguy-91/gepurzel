import { describe, expect, it } from 'vitest';
import { createSessionToken, hashSessionToken } from './session-token';

describe('Session-Token', () => {
  it('erzeugt lange, zufällige Tokens', () => {
    const a = createSessionToken();
    const b = createSessionToken();
    expect(a).not.toBe(b);
    expect(a.length).toBeGreaterThanOrEqual(43);
  });

  it('hasht deterministisch und speichert nie das Token selbst', () => {
    const token = createSessionToken();
    expect(hashSessionToken(token)).toBe(hashSessionToken(token));
    expect(hashSessionToken(token)).not.toContain(token);
  });
});
