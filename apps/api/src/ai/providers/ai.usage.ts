import { Injectable } from '@nestjs/common';

const REQUESTS_PER_WINDOW = 30;
const WINDOW_MS = 10 * 60_000;

/** Einfaches Ratenlimit je Person für alles, was KI-Kosten verursacht (im Speicher, eine Instanz) */
@Injectable()
export class AiUsage {
  private readonly usage = new Map<string, number[]>();

  allow(userId: string, now = Date.now()): boolean {
    const recent = (this.usage.get(userId) ?? []).filter((t) => now - t < WINDOW_MS);
    const allowed = recent.length < REQUESTS_PER_WINDOW;
    if (allowed) recent.push(now);
    this.usage.set(userId, recent);
    return allowed;
  }
}
