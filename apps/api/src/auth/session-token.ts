import { createHash, randomBytes } from 'node:crypto';

export const SESSION_COOKIE = 'gp_session';

/** Zufälliges Token für das Cookie. 32 Byte = 256 Bit. */
export function createSessionToken(): string {
  return randomBytes(32).toString('base64url');
}

/** In der Datenbank liegt nur dieser Hash. Ein Datenbank-Leak verrät so keine gültigen Sitzungen. */
export function hashSessionToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
