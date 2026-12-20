/**
 * End-to-End-Test: startet die gebaute API (dist/main.js) gegen eine echte, leere Test-Datenbank.
 *
 * Voraussetzungen:
 *   - `npm run build -w @gepurzel/api`
 *   - E2E_DATABASE_URL zeigt auf eine Datenbank, deren Name "test" oder "e2e" enthält.
 *     Sie wird vor dem Test geleert! Niemals auf die Produktions- oder Entwicklungsdatenbank zeigen lassen.
 */
import { spawn, execSync, type ChildProcess } from 'node:child_process';
import { resolve } from 'node:path';
import { PrismaPg } from '@prisma/adapter-pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaClient } from '../src/generated/prisma/client';

const DATABASE_URL = process.env['E2E_DATABASE_URL'];
const PORT = 3999;
const BASE = `http://127.0.0.1:${PORT}/api`;
const apiDir = resolve(__dirname, '..');

function assertSafeDatabase(url: string): void {
  const name = new URL(url).pathname.replace('/', '');
  if (!/test|e2e/i.test(name)) {
    throw new Error(
      `E2E_DATABASE_URL muss auf eine Test-Datenbank zeigen (Name enthält "test"/"e2e"), nicht auf "${name}".`,
    );
  }
}

async function waitForHealth(timeoutMs = 20_000): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${BASE}/health`);
      if (res.ok) return;
    } catch {
      // Server startet noch
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('API ist nicht rechtzeitig gestartet');
}

function json(method: string, body: unknown, cookie?: string): RequestInit {
  return {
    method,
    headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}) },
    body: JSON.stringify(body),
  };
}

function sessionCookie(res: Response): string {
  const header = res.headers.get('set-cookie') ?? '';
  const match = /gp_session=[^;]+/.exec(header);
  if (!match) throw new Error('Kein Session-Cookie erhalten');
  return match[0];
}

describe.skipIf(!DATABASE_URL)('Auth und Haushalt (E2E)', () => {
  let server: ChildProcess | undefined;
  let ownerCookie = '';

  beforeAll(async () => {
    const url = DATABASE_URL!;
    assertSafeDatabase(url);
    const env = { ...process.env, DATABASE_URL: url };

    execSync('npx prisma migrate deploy', { cwd: apiDir, env, stdio: 'pipe' });

    const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
    await prisma.$executeRawUnsafe(
      'TRUNCATE TABLE "sessions", "memberships", "users", "households" CASCADE',
    );
    await prisma.$disconnect();

    server = spawn(process.execPath, ['dist/main.js'], {
      cwd: apiDir,
      env: { ...env, PORT: String(PORT), NODE_ENV: 'test', COOKIE_SECURE: 'false' },
      stdio: 'inherit',
    });
    await waitForHealth();
  }, 60_000);

  afterAll(() => {
    server?.kill('SIGTERM');
  });

  it('meldet einen gesunden Zustand', async () => {
    const res = await fetch(`${BASE}/health`);
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ status: 'ok', database: 'ok' });
  });

  it('verlangt anfangs die Ersteinrichtung', async () => {
    const res = await fetch(`${BASE}/auth/status`);
    expect(await res.json()).toEqual({ setupRequired: true });
  });

  it('lehnt Anfragen ohne Anmeldung ab', async () => {
    expect((await fetch(`${BASE}/auth/me`)).status).toBe(401);
  });

  it('richtet Haushalt und erstes Konto ein', async () => {
    const res = await fetch(
      `${BASE}/auth/setup`,
      json('POST', {
        householdName: 'Bärenhöhle',
        displayName: 'Alex',
        email: 'alex@example.test',
        password: 'ein-langes-passwort',
      }),
    );
    expect(res.status).toBe(204);
    ownerCookie = sessionCookie(res);
    expect(res.headers.get('set-cookie')).toMatch(/HttpOnly/i);

    const me = await fetch(`${BASE}/auth/me`, { headers: { cookie: ownerCookie } });
    expect(await me.json()).toMatchObject({
      user: { displayName: 'Alex', email: 'alex@example.test' },
      household: { name: 'Bärenhöhle', role: 'OWNER' },
    });
  });

  it('erlaubt die Ersteinrichtung nur einmal', async () => {
    const res = await fetch(
      `${BASE}/auth/setup`,
      json('POST', {
        householdName: 'Zweiter Versuch',
        displayName: 'Mallory',
        email: 'mallory@example.test',
        password: 'ein-langes-passwort',
      }),
    );
    expect(res.status).toBe(409);
  });

  it('lehnt falsche Passwörter ab', async () => {
    const res = await fetch(
      `${BASE}/auth/login`,
      json('POST', { email: 'alex@example.test', password: 'falsch' }),
    );
    expect(res.status).toBe(401);
  });

  it('lehnt schreibende Anfragen ohne JSON ab (CSRF-Schutz)', async () => {
    const res = await fetch(`${BASE}/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: 'email=alex@example.test&password=x',
    });
    expect(res.status).toBe(415);
  });

  it('legt ein Haushaltsmitglied an, das sich anmelden kann', async () => {
    const created = await fetch(
      `${BASE}/household/members`,
      json(
        'POST',
        { displayName: 'Sam', email: 'sam@example.test', password: 'noch-ein-passwort' },
        ownerCookie,
      ),
    );
    expect(created.status).toBe(201);

    const login = await fetch(
      `${BASE}/auth/login`,
      json('POST', { email: 'SAM@example.test', password: 'noch-ein-passwort' }),
    );
    expect(login.status).toBe(204);
    const memberCookie = sessionCookie(login);

    const members = await fetch(`${BASE}/household/members`, { headers: { cookie: memberCookie } });
    expect(await members.json()).toHaveLength(2);

    const forbidden = await fetch(
      `${BASE}/household/members`,
      json(
        'POST',
        { displayName: 'X', email: 'x@example.test', password: 'noch-ein-passwort' },
        memberCookie,
      ),
    );
    expect(forbidden.status).toBe(403);
  });

  it('meldet ab und macht die Sitzung ungültig', async () => {
    const res = await fetch(`${BASE}/auth/logout`, json('POST', {}, ownerCookie));
    expect(res.status).toBe(204);
    expect((await fetch(`${BASE}/auth/me`, { headers: { cookie: ownerCookie } })).status).toBe(401);
  });
});
