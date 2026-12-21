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

  it('verwaltet Termine: gemeinsam, im Zeitraum, nur mit Personen des Haushalts', async () => {
    const headers = { cookie: ownerCookie };
    const members = (await (await fetch(`${BASE}/household/members`, { headers })).json()) as {
      id: string;
    }[];
    const ids = members.map((m) => m.id);

    const created = await fetch(
      `${BASE}/events`,
      json(
        'POST',
        {
          title: 'Abendessen',
          startsAt: '2026-12-20T18:00:00.000Z',
          endsAt: '2026-12-20T19:30:00.000Z',
          participantIds: ids,
        },
        ownerCookie,
      ),
    );
    expect(created.status).toBe(201);
    const event = (await created.json()) as { id: string; participantIds: string[] };
    expect(event.participantIds).toHaveLength(2);

    const inRange = await fetch(
      `${BASE}/events?from=2026-12-20T00:00:00.000Z&to=2026-12-21T00:00:00.000Z`,
      { headers },
    );
    expect(await inRange.json()).toHaveLength(1);
    const outOfRange = await fetch(
      `${BASE}/events?from=2026-12-21T00:00:00.000Z&to=2026-12-22T00:00:00.000Z`,
      { headers },
    );
    expect(await outOfRange.json()).toHaveLength(0);

    const stranger = await fetch(
      `${BASE}/events`,
      json(
        'POST',
        {
          title: 'Fremd',
          startsAt: '2026-12-20T18:00:00.000Z',
          endsAt: '2026-12-20T19:00:00.000Z',
          participantIds: ['00000000-0000-4000-8000-000000000000'],
        },
        ownerCookie,
      ),
    );
    expect(stranger.status).toBe(400);

    const removed = await fetch(`${BASE}/events/${event.id}`, json('DELETE', {}, ownerCookie));
    expect(removed.status).toBe(204);
  });

  it('verwaltet To-dos: Erinnerungen bleiben beim Abhaken erhalten, Vorschläge ohne Datum', async () => {
    const reminder = await fetch(
      `${BASE}/todos`,
      json(
        'POST',
        { title: 'Gelbe Tonne', dueDate: '2026-12-20', kind: 'REMINDER', color: 'yellow' },
        ownerCookie,
      ),
    );
    expect(reminder.status).toBe(201);
    const { id } = (await reminder.json()) as { id: string };

    const done = await fetch(`${BASE}/todos/${id}`, json('PATCH', { done: true }, ownerCookie));
    expect(await done.json()).toMatchObject({
      done: true,
      kind: 'REMINDER',
      color: 'yellow',
      dueDate: '2026-12-20',
    });

    await fetch(`${BASE}/todos`, json('POST', { title: 'Keller aufräumen' }, ownerCookie));
    const suggestions = await fetch(`${BASE}/todos/suggestions?date=2026-12-20`, {
      headers: { cookie: ownerCookie },
    });
    expect(await suggestions.json()).toEqual([
      expect.objectContaining({ todo: expect.objectContaining({ title: 'Keller aufräumen' }) }),
    ]);
  });

  /** Erste Einkaufsliste des Haushalts (wird beim ersten Abruf angelegt) */
  async function listId(): Promise<string> {
    const lists = (await (
      await fetch(`${BASE}/shopping/lists`, { headers: { cookie: ownerCookie } })
    ).json()) as { id: string }[];
    return lists[0]!.id;
  }

  it('legt eine Startliste an und verwaltet weitere Einkaufslisten', async () => {
    const start = (await (
      await fetch(`${BASE}/shopping/lists`, { headers: { cookie: ownerCookie } })
    ).json()) as { id: string; name: string; openCount: number }[];
    expect(start).toEqual([expect.objectContaining({ name: 'Einkaufsliste', openCount: 0 })]);

    const party = (await (
      await fetch(`${BASE}/shopping/lists`, json('POST', { name: 'Party' }, ownerCookie))
    ).json()) as { id: string };
    await fetch(`${BASE}/shopping`, json('POST', { listId: party.id, name: 'Chips' }, ownerCookie));

    // Artikel gehören nur zu ihrer Liste
    const partyItems = (await (
      await fetch(`${BASE}/shopping?list=${party.id}`, { headers: { cookie: ownerCookie } })
    ).json()) as { name: string }[];
    expect(partyItems.map((i) => i.name)).toEqual(['Chips']);
    const mainItems = (await (
      await fetch(`${BASE}/shopping?list=${start[0]!.id}`, { headers: { cookie: ownerCookie } })
    ).json()) as unknown[];
    expect(mainItems).toEqual([]);

    const renamed = await fetch(
      `${BASE}/shopping/lists/${party.id}`,
      json('PATCH', { name: 'Geburtstag' }, ownerCookie),
    );
    expect(await renamed.json()).toMatchObject({ name: 'Geburtstag', openCount: 1 });

    expect(
      (await fetch(`${BASE}/shopping/lists/${party.id}`, json('DELETE', {}, ownerCookie))).status,
    ).toBe(204);
    // Die letzte Liste lässt sich nicht löschen
    expect(
      (await fetch(`${BASE}/shopping/lists/${start[0]!.id}`, json('DELETE', {}, ownerCookie)))
        .status,
    ).toBe(400);
  });

  it('führt doppelte Einkaufsartikel zusammen und erkennt die Kategorie', async () => {
    const first = (await (
      await fetch(
        `${BASE}/shopping`,
        json('POST', { listId: await listId(), name: 'Tomaten' }, ownerCookie),
      )
    ).json()) as { id: string; category: string };
    expect(first.category).toBe('produce');

    const again = (await (
      await fetch(
        `${BASE}/shopping`,
        json('POST', { listId: await listId(), name: 'tomaten', quantity: '1 kg' }, ownerCookie),
      )
    ).json()) as { id: string; quantity: string };
    expect(again).toMatchObject({ id: first.id, quantity: '1 kg' });

    await fetch(`${BASE}/shopping/${first.id}`, json('PATCH', { done: true }, ownerCookie));
    const list = (await (
      await fetch(`${BASE}/shopping?list=${await listId()}`, { headers: { cookie: ownerCookie } })
    ).json()) as { done: boolean }[];
    expect(list).toEqual([expect.objectContaining({ done: true })]);
  });

  it('merkt sich unbekannte Artikel samt korrigierter Kategorie', async () => {
    const item = (await (
      await fetch(
        `${BASE}/shopping`,
        json('POST', { listId: await listId(), name: 'Spielekonsole' }, ownerCookie),
      )
    ).json()) as { id: string; category: string };
    expect(item.category).toBe('other');

    await fetch(
      `${BASE}/shopping/${item.id}`,
      json('PATCH', { category: 'household' }, ownerCookie),
    );
    const articles = (await (
      await fetch(`${BASE}/shopping/articles`, { headers: { cookie: ownerCookie } })
    ).json()) as { name: string; category: string }[];
    expect(articles).toContainEqual(
      expect.objectContaining({ name: 'Spielekonsole', category: 'household' }),
    );

    // Später erneut eingetragen: die gewählte Kategorie bleibt
    await fetch(`${BASE}/shopping/${item.id}`, json('DELETE', {}, ownerCookie));
    const again = (await (
      await fetch(
        `${BASE}/shopping`,
        json('POST', { listId: await listId(), name: 'spielekonsole' }, ownerCookie),
      )
    ).json()) as { category: string };
    expect(again.category).toBe('household');
  });

  it('legt Startmärkte an und speichert eine eigene Reihenfolge', async () => {
    const stores = (await (
      await fetch(`${BASE}/shopping/stores`, { headers: { cookie: ownerCookie } })
    ).json()) as { id: string; name: string; categoryOrder: string[] }[];
    expect(stores.map((s) => s.name)).toEqual(['Standard', 'REWE Andernach', 'HIT Andernach']);
    expect(stores[0]!.categoryOrder[0]).toBe('produce');

    const res = await fetch(
      `${BASE}/shopping/stores/${stores[1]!.id}`,
      json('PATCH', { name: 'REWE', categoryOrder: ['drinks', 'produce'] }, ownerCookie),
    );
    const updated = (await res.json()) as { name: string; categoryOrder: string[] };
    expect(updated.name).toBe('REWE');
    // Fehlende Kategorien werden hinten ergänzt
    expect(updated.categoryOrder.slice(0, 3)).toEqual(['drinks', 'produce', 'bakery']);
    expect(updated.categoryOrder).toHaveLength(stores[0]!.categoryOrder.length);

    const bad = await fetch(
      `${BASE}/shopping/stores/${stores[1]!.id}`,
      json('PATCH', { name: 'X', categoryOrder: ['drinks', 'drinks'] }, ownerCookie),
    );
    expect(bad.status).toBe(400);

    const created = await fetch(
      `${BASE}/shopping/stores`,
      json('POST', { name: 'Aldi' }, ownerCookie),
    );
    expect(created.status).toBe(201);
    const { id } = (await created.json()) as { id: string };
    expect(
      (await fetch(`${BASE}/shopping/stores/${id}`, json('DELETE', {}, ownerCookie))).status,
    ).toBe(204);
  });

  it('unterstützt mehrere Haushalte pro Person, getrennt pro Sitzung', async () => {
    // Zweite Sitzung von Alex: Wechsel dort ändert die erste Sitzung nicht
    const login = await fetch(
      `${BASE}/auth/login`,
      json('POST', { email: 'alex@example.test', password: 'ein-langes-passwort' }),
    );
    const second = sessionCookie(login);
    const me = async (cookie: string) =>
      (await (await fetch(`${BASE}/auth/me`, { headers: { cookie } })).json()) as {
        household: { id: string; name: string; role: string };
        households: { id: string; name: string }[];
      };
    const home = (await me(ownerCookie)).household;

    expect(
      (await fetch(`${BASE}/household/new`, json('POST', { name: 'Ferienhaus' }, second))).status,
    ).toBe(204);
    const afterCreate = await me(second);
    expect(afterCreate.household).toMatchObject({ name: 'Ferienhaus', role: 'OWNER' });
    expect(afterCreate.households.map((h) => h.name)).toEqual(['Bärenhöhle', 'Ferienhaus']);
    expect((await me(ownerCookie)).household.name).toBe('Bärenhöhle');

    // Daten sind pro Haushalt getrennt: der neue Haushalt hat eine eigene, leere Startliste
    const lists = (await (
      await fetch(`${BASE}/shopping/lists`, { headers: { cookie: second } })
    ).json()) as { id: string; openCount: number }[];
    expect(lists).toEqual([expect.objectContaining({ openCount: 0 })]);
    expect(lists[0]!.id).not.toBe(await listId());

    // Vorhandenes Konto per E-Mail hinzufügen (ohne Passwort), doppelt geht nicht
    const added = await fetch(
      `${BASE}/household/members`,
      json('POST', { displayName: 'egal', email: 'sam@example.test' }, second),
    );
    expect(added.status).toBe(201);
    expect(await added.json()).toMatchObject({ displayName: 'Sam' });
    expect(
      (
        await fetch(
          `${BASE}/household/members`,
          json('POST', { displayName: 'Sam', email: 'sam@example.test' }, second),
        )
      ).status,
    ).toBe(409);
    // Neues Konto braucht ein Startpasswort
    expect(
      (
        await fetch(
          `${BASE}/household/members`,
          json('POST', { displayName: 'Neu', email: 'neu@example.test' }, second),
        )
      ).status,
    ).toBe(400);

    // Zurückwechseln; fremde Haushalte sind tabu
    expect(
      (await fetch(`${BASE}/household/switch`, json('POST', { householdId: home.id }, second)))
        .status,
    ).toBe(204);
    expect((await me(second)).household.name).toBe('Bärenhöhle');
    expect(
      (
        await fetch(
          `${BASE}/household/switch`,
          json('POST', { householdId: '00000000-0000-4000-8000-000000000000' }, second),
        )
      ).status,
    ).toBe(403);
  });

  it('zeigt Google Kalender ohne Zugangsdaten als nicht eingerichtet', async () => {
    const res = await fetch(`${BASE}/integrations/google`, { headers: { cookie: ownerCookie } });
    expect(await res.json()).toMatchObject({ configured: false, connected: false });
  });

  it('meldet ab und macht die Sitzung ungültig', async () => {
    const res = await fetch(`${BASE}/auth/logout`, json('POST', {}, ownerCookie));
    expect(res.status).toBe(204);
    expect((await fetch(`${BASE}/auth/me`, { headers: { cookie: ownerCookie } })).status).toBe(401);
  });
});
