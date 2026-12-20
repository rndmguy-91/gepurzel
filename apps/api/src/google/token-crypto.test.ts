import { randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { decryptToken, encryptToken } from './token-crypto';

const key = randomBytes(32).toString('base64');

describe('Token-Verschlüsselung', () => {
  it('entschlüsselt, was sie verschlüsselt hat, und erzeugt jedes Mal anderen Text', () => {
    const a = encryptToken('1//refresh-token', key);
    const b = encryptToken('1//refresh-token', key);
    expect(a).not.toBe(b);
    expect(a).not.toContain('refresh');
    expect(decryptToken(a, key)).toBe('1//refresh-token');
  });

  it('lehnt veränderte Daten und falsche Schlüssel ab', () => {
    const encrypted = encryptToken('geheim', key);
    const parts = encrypted.split('.');
    parts[3] = Buffer.from('anders').toString('base64url');
    expect(() => decryptToken(parts.join('.'), key)).toThrow();
    expect(() => decryptToken(encrypted, randomBytes(32).toString('base64'))).toThrow();
  });
});
