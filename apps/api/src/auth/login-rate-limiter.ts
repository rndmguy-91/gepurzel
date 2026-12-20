import { Injectable } from '@nestjs/common';

interface Bucket {
  count: number;
  resetAt: number;
}

/**
 * Einfacher Schutz gegen Passwort-Raten: höchstens `maxAttempts` Fehlversuche je Schlüssel
 * (E-Mail + IP) innerhalb von `windowMs`. Im Speicher, reicht für eine einzelne Instanz.
 */
@Injectable()
export class LoginRateLimiter {
  private readonly buckets = new Map<string, Bucket>();

  constructor(
    private readonly maxAttempts = 10,
    private readonly windowMs = 15 * 60 * 1000,
  ) {}

  isBlocked(key: string, now = Date.now()): boolean {
    const bucket = this.buckets.get(key);
    if (!bucket) return false;
    if (bucket.resetAt <= now) {
      this.buckets.delete(key);
      return false;
    }
    return bucket.count >= this.maxAttempts;
  }

  registerFailure(key: string, now = Date.now()): void {
    const bucket = this.buckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      this.buckets.set(key, { count: 1, resetAt: now + this.windowMs });
    } else {
      bucket.count += 1;
    }
    if (this.buckets.size > 10_000) this.prune(now);
  }

  reset(key: string): void {
    this.buckets.delete(key);
  }

  private prune(now: number): void {
    for (const [key, bucket] of this.buckets) {
      if (bucket.resetAt <= now) this.buckets.delete(key);
    }
  }
}
