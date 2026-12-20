import { describe, expect, it } from 'vitest';
import { LoginRateLimiter } from './login-rate-limiter';

describe('LoginRateLimiter', () => {
  it('sperrt nach zu vielen Fehlversuchen und gibt nach Ablauf wieder frei', () => {
    const limiter = new LoginRateLimiter(3, 1000);
    const now = 1_000_000;
    for (let i = 0; i < 3; i++) limiter.registerFailure('a', now);
    expect(limiter.isBlocked('a', now)).toBe(true);
    expect(limiter.isBlocked('b', now)).toBe(false);
    expect(limiter.isBlocked('a', now + 1001)).toBe(false);
  });

  it('setzt den Zähler nach erfolgreicher Anmeldung zurück', () => {
    const limiter = new LoginRateLimiter(2, 1000);
    limiter.registerFailure('a', 0);
    limiter.registerFailure('a', 0);
    limiter.reset('a');
    expect(limiter.isBlocked('a', 0)).toBe(false);
  });
});
