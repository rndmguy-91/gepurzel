/**
 * End-to-End-Test: startet die gebaute API (dist/main.js) gegen eine echte, leere Test-Datenbank.
 *
 * Voraussetzungen:
 *   - `npm run build -w @gepurzel/api`
 *   - E2E_DATABASE_URL zeigt auf eine Datenbank, deren Name "test" oder "e2e" enthält.
 *     Sie wird vor dem Test geleert! Niemals auf die Produktions- oder Entwicklungsdatenbank zeigen lassen.
 */
import { spawn, execSync, type ChildProcess } from 'node:child_process';
import { createServer, type Server } from 'node:http';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { PrismaPg } from '@prisma/adapter-pg';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { CatalogArticleDto } from '@gepurzel/shared';
import { catalogSeed } from '@gepurzel/shared/catalog';
import { PrismaClient } from '../src/generated/prisma/client';
import type { PrismaService } from '../src/prisma/prisma.service';
import { CatalogService } from '../src/shopping/catalog.service';

const DATABASE_URL = process.env['E2E_DATABASE_URL'];
const PORT = 3999;
/** Nachgebildeter OpenAI-Dienst: CI löst nie echte (kostenpflichtige) KI-Anfragen aus */
const OPENAI_PORT = 3998;

type FakeOpenAiRequest = {
  instructions: string;
  input: { type?: string; role?: string; content?: unknown; call_id?: string; output?: string }[];
  tools: { name: string; strict: boolean; parameters: Record<string, unknown> }[];
  store: boolean;
  text?: { format?: { name?: string } };
  prompt?: string;
};
let openAiHandler: (body: FakeOpenAiRequest) => unknown[] = () => [fakeMessage('Hallo!')];
const openAiRequests: { body: FakeOpenAiRequest; authorization: string | undefined }[] = [];

function fakeMessage(text: string) {
  return {
    type: 'message',
    id: 'msg_test',
    role: 'assistant',
    status: 'completed',
    content: [{ type: 'output_text', text, annotations: [] }],
  };
}

function fakeCall(name: string, args: unknown, id: string) {
  return {
    type: 'function_call',
    id: `fc_${id}`,
    call_id: `call_${id}`,
    name,
    arguments: JSON.stringify(args),
    status: 'completed',
  };
}

function startFakeOpenAi(): Promise<Server> {
  const picture = sharp({
    create: { width: 1536, height: 1024, channels: 3, background: '#c96' },
  })
    .jpeg()
    .toBuffer();
  const fake = createServer((req, res) => {
    let raw = '';
    req.on('data', (chunk: Buffer) => (raw += chunk.toString()));
    req.on('end', () => {
      const body = JSON.parse(raw) as FakeOpenAiRequest;
      openAiRequests.push({ body, authorization: req.headers.authorization });
      res.setHeader('content-type', 'application/json');
      if (req.url?.includes('/images/')) {
        void picture.then((image) =>
          res.end(JSON.stringify({ created: 0, data: [{ b64_json: image.toString('base64') }] })),
        );
        return;
      }
      res.end(
        JSON.stringify({
          id: `resp_${openAiRequests.length}`,
          object: 'response',
          created_at: 0,
          status: 'completed',
          model: 'test-model',
          output: openAiHandler(body),
          error: null,
          incomplete_details: null,
          instructions: null,
          metadata: {},
          parallel_tool_calls: true,
          temperature: null,
          tool_choice: 'auto',
          tools: [],
          top_p: null,
        }),
      );
    });
  });
  return new Promise((done) => fake.listen(OPENAI_PORT, '127.0.0.1', () => done(fake)));
}

/** Ergebnisse der Werkzeuge, die die API in dieser Anfrage an „OpenAI“ geschickt hat */
const toolOutputs = (body: FakeOpenAiRequest) =>
  body.input
    .filter((item) => item.type === 'function_call_output')
    .map((item) => JSON.parse(item.output ?? '{}') as Record<string, unknown>);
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
  let fakeOpenAi: Server | undefined;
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

    fakeOpenAi = await startFakeOpenAi();
    server = spawn(process.execPath, ['dist/main.js'], {
      cwd: apiDir,
      env: {
        ...env,
        PORT: String(PORT),
        NODE_ENV: 'test',
        COOKIE_SECURE: 'false',
        OPENAI_API_KEY: 'sk-test-nicht-echt',
        OPENAI_BASE_URL: `http://127.0.0.1:${OPENAI_PORT}/v1`,
        OPENAI_MODEL: 'test-model',
        OPENAI_REASONING_EFFORT: '',
      },
      stdio: 'inherit',
    });
    await waitForHealth();
  }, 60_000);

  afterAll(() => {
    server?.kill('SIGTERM');
    fakeOpenAi?.close();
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

  it('plant Aufgaben unabhängig von der Fälligkeit und zeigt sie im Kalenderzeitraum', async () => {
    const headers = { cookie: ownerCookie };
    const patch = (id: string, body: unknown, cookie = ownerCookie) =>
      fetch(`${BASE}/todos/${id}`, json('PATCH', body, cookie));

    // Ungeplante Aufgabe: nur der Titel
    const created = await fetch(
      `${BASE}/todos`,
      json('POST', { title: 'Steuererklärung', dueDate: '2027-01-15' }, ownerCookie),
    );
    expect(created.status).toBe(201);
    const task = (await created.json()) as { id: string };
    expect(task).toMatchObject({ slots: [], assigneeIds: [] });

    // Uhrzeit ohne Datum geht nicht, ebenso ein Termin über Mitternacht
    expect((await patch(task.id, { slots: [{ startMinute: 600 }] })).status).toBe(400);
    expect(
      (
        await patch(task.id, {
          slots: [{ plannedDate: '2026-12-27', startMinute: 23 * 60, durationMinutes: 120 }],
        })
      ).status,
    ).toBe(400);

    // Nachträglich einplanen (Sonntag 10–12 Uhr): die Fälligkeit bleibt
    const planned = await patch(task.id, {
      slots: [{ plannedDate: '2026-12-27', startMinute: 600, durationMinutes: 120 }],
    });
    expect(await planned.json()).toMatchObject({
      slots: [{ plannedDate: '2026-12-27', startMinute: 600, durationMinutes: 120 }],
      dueDate: '2027-01-15',
    });

    // Mehrere Termine: zusätzlich Montag 14 Uhr; im Kalender an beiden Tagen, nur einmal je Abfrage
    await patch(task.id, {
      slots: [
        { plannedDate: '2026-12-28', startMinute: 840, durationMinutes: 120 },
        { plannedDate: '2026-12-27', startMinute: 600, durationMinutes: 120 },
      ],
    });
    const inRange = (await (
      await fetch(`${BASE}/todos/scheduled?from=2026-12-27&to=2026-12-28`, { headers })
    ).json()) as { id: string; slots: unknown[] }[];
    expect(inRange).toEqual([
      expect.objectContaining({
        id: task.id,
        // sortiert nach Tag
        slots: [
          expect.objectContaining({
            plannedDate: '2026-12-27',
            startMinute: 600,
            durationMinutes: 120,
          }),
          expect.objectContaining({
            plannedDate: '2026-12-28',
            startMinute: 840,
            durationMinutes: 120,
          }),
        ],
      }),
    ]);

    // Uhrzeit entfernen: ganztägig, Dauer weg
    expect(
      await (
        await patch(task.id, {
          slots: [{ plannedDate: '2026-12-28', startMinute: null, durationMinutes: 60 }],
        })
      ).json(),
    ).toMatchObject({
      slots: [{ plannedDate: '2026-12-28', startMinute: null, durationMinutes: null }],
    });

    // Planung entfernen: wieder ungeplant, Fälligkeit unverändert
    expect(await (await patch(task.id, { slots: [] })).json()).toMatchObject({
      slots: [],
      dueDate: '2027-01-15',
    });
    expect(
      (await (
        await fetch(`${BASE}/todos/scheduled?from=2026-12-01&to=2027-01-31`, { headers })
      ).json()) as unknown[],
    ).not.toEqual(expect.arrayContaining([expect.objectContaining({ id: task.id })]));
  });

  it('erledigt gemeinsame Aufgaben für alle und merkt sich, wer es war', async () => {
    const members = (await (
      await fetch(`${BASE}/household/members`, { headers: { cookie: ownerCookie } })
    ).json()) as { id: string; displayName: string }[];
    const alex = members.find((m) => m.displayName === 'Alex')!.id;
    const sam = members.find((m) => m.displayName === 'Sam')!.id;
    const samLogin = await fetch(
      `${BASE}/auth/login`,
      json('POST', { email: 'sam@example.test', password: 'noch-ein-passwort' }),
    );
    const samCookie = sessionCookie(samLogin);

    const created = (await (
      await fetch(
        `${BASE}/todos`,
        json(
          'POST',
          {
            title: 'Lodge aufräumen',
            slots: [{ plannedDate: '2026-12-22', startMinute: 14 * 60, durationMinutes: 120 }],
            assigneeIds: [alex, sam, sam],
          },
          ownerCookie,
        ),
      )
    ).json()) as { id: string; assigneeIds: string[] };
    expect(created.assigneeIds).toEqual([alex, sam]);

    // Sam hakt ab: erledigt für alle, mit Person und Zeitpunkt
    const done = (await (
      await fetch(`${BASE}/todos/${created.id}`, json('PATCH', { done: true }, samCookie))
    ).json()) as { done: boolean; doneById: string; doneAt: string };
    expect(done).toMatchObject({ done: true, doneById: sam });
    const seenByAlex = (await (
      await fetch(`${BASE}/todos`, { headers: { cookie: ownerCookie } })
    ).json()) as { id: string; done: boolean }[];
    expect(seenByAlex.find((t) => t.id === created.id)?.done).toBe(true);

    // Nochmals abhaken ändert nichts, wieder öffnen löscht Person und Zeitpunkt
    const again = (await (
      await fetch(`${BASE}/todos/${created.id}`, json('PATCH', { done: true }, ownerCookie))
    ).json()) as { doneById: string; doneAt: string };
    expect(again).toMatchObject({ doneById: sam, doneAt: done.doneAt });
    expect(
      await (
        await fetch(`${BASE}/todos/${created.id}`, json('PATCH', { done: false }, ownerCookie))
      ).json(),
    ).toMatchObject({ done: false, doneAt: null, doneById: null });

    // Fremde Personen lassen sich nicht zuweisen
    expect(
      (
        await fetch(
          `${BASE}/todos`,
          json(
            'POST',
            { title: 'x', assigneeIds: ['00000000-0000-4000-8000-000000000000'] },
            ownerCookie,
          ),
        )
      ).status,
    ).toBe(400);
  });

  it('ordnet Aufgaben einem Termin zu, ohne dessen Zeit zu übernehmen', async () => {
    const members = (await (
      await fetch(`${BASE}/household/members`, { headers: { cookie: ownerCookie } })
    ).json()) as { id: string }[];
    const event = (await (
      await fetch(
        `${BASE}/events`,
        json(
          'POST',
          {
            title: 'Weihnachtsessen',
            startsAt: '2026-12-24T16:00:00.000Z',
            endsAt: '2026-12-24T20:00:00.000Z',
            participantIds: members.map((m) => m.id),
          },
          ownerCookie,
        ),
      )
    ).json()) as { id: string };

    for (const title of ['Einkaufen', 'Antipasti vorbereiten', 'Tisch decken']) {
      const res = await fetch(
        `${BASE}/todos`,
        json('POST', { title, eventId: event.id }, ownerCookie),
      );
      expect(await res.json()).toMatchObject({ eventId: event.id, slots: [] });
    }
    const checklist = (await (
      await fetch(`${BASE}/todos/by-event?eventId=${event.id}`, {
        headers: { cookie: ownerCookie },
      })
    ).json()) as { title: string }[];
    expect(checklist.map((t) => t.title)).toEqual([
      'Einkaufen',
      'Antipasti vorbereiten',
      'Tisch decken',
    ]);

    // Termin löschen: die Aufgaben bleiben, nur ohne Verknüpfung
    await fetch(`${BASE}/events/${event.id}`, json('DELETE', {}, ownerCookie));
    const all = (await (
      await fetch(`${BASE}/todos`, { headers: { cookie: ownerCookie } })
    ).json()) as { title: string; eventId: string | null }[];
    expect(all.find((t) => t.title === 'Tisch decken')?.eventId).toBeNull();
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

  it('liefert allen Haushalten den vollständigen Artikelkatalog, ohne die Liste zu füllen', async () => {
    expect((await fetch(`${BASE}/shopping/catalog`)).status).toBe(401);
    const catalog = (await (
      await fetch(`${BASE}/shopping/catalog`, { headers: { cookie: ownerCookie } })
    ).json()) as CatalogArticleDto[];
    expect(catalog).toHaveLength(catalogSeed.length);
    expect(catalog.find((a) => a.id === 'carrot')).toEqual({
      id: 'carrot',
      name: 'Möhren',
      nameEn: 'Carrot',
      synonyms: expect.arrayContaining(['Karotte', 'Karotten', 'Möhre']) as string[],
      category: 'produce',
      icon: 'ingredients/carrot',
      iconVariants: [],
      quantityProfile: 'kilo',
      unit: 'kg',
      amounts: [0.5, 1, 1.5, 2, 2.5, 5],
      popular: true,
    });
    const items = (await (
      await fetch(`${BASE}/shopping?list=${await listId()}`, { headers: { cookie: ownerCookie } })
    ).json()) as unknown[];
    expect(items.length).toBeLessThan(5);
  });

  it('gleicht den Katalog beliebig oft ab, ohne Dubletten und ohne eigene Artikel zu ändern', async () => {
    const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: DATABASE_URL! }) });
    try {
      // Eigene Kategorie des Haushalts für einen Katalogartikel
      const item = (await (
        await fetch(
          `${BASE}/shopping`,
          json(
            'POST',
            { listId: await listId(), name: 'Karotten', category: 'frozen' },
            ownerCookie,
          ),
        )
      ).json()) as { id: string; category: string; icon: string };
      expect(item).toMatchObject({ category: 'frozen', icon: 'ingredients/carrot' });
      const own = await prisma.shoppingArticle.findMany({ orderBy: { id: 'asc' } });

      const service = new CatalogService(prisma as unknown as PrismaService);
      expect(await service.sync()).toBe(0);

      // Veraltete, fehlende und überzählige Zeilen werden repariert, danach ist wieder Ruhe
      await prisma.catalogArticle.update({ where: { id: 'apple' }, data: { name: 'Alt' } });
      await prisma.catalogArticle.delete({ where: { id: 'milk' } });
      await prisma.catalogArticle.create({
        data: {
          id: 'x',
          name: 'X',
          nameEn: 'X',
          category: 'other',
          quantityProfile: 'pack',
          unit: 'pack',
        },
      });
      expect(await service.sync()).toBe(3);
      expect(await service.sync()).toBe(0);
      expect(await prisma.catalogArticle.count()).toBe(catalogSeed.length);
      expect(await prisma.shoppingArticle.findMany({ orderBy: { id: 'asc' } })).toEqual(own);

      await fetch(`${BASE}/shopping/${item.id}`, json('DELETE', {}, ownerCookie));
      const again = (await (
        await fetch(
          `${BASE}/shopping`,
          json('POST', { listId: await listId(), name: 'karotten' }, ownerCookie),
        )
      ).json()) as { id: string; category: string };
      expect(again.category).toBe('frozen');
      await fetch(`${BASE}/shopping/${again.id}`, json('DELETE', {}, ownerCookie));
    } finally {
      await prisma.$disconnect();
    }
  });

  it('merkt sich das gewählte Icon eines Artikels, aber nur vorhandene Icons', async () => {
    const add = async (name: string) =>
      (await (
        await fetch(`${BASE}/shopping`, json('POST', { listId: await listId(), name }, ownerCookie))
      ).json()) as { id: string; icon: string | null };
    const item = await add('Wanderkarte');
    expect(item.icon).toBeNull();
    const patch = (icon: string) =>
      fetch(`${BASE}/shopping/${item.id}`, json('PATCH', { icon }, ownerCookie));
    expect((await patch('../../geheim')).status).toBe(400);
    expect(await (await patch('symbol/book')).json()).toMatchObject({ icon: 'symbol/book' });

    await fetch(`${BASE}/shopping/${item.id}`, json('DELETE', {}, ownerCookie));
    const again = await add('wanderkarte');
    expect(again.icon).toBe('symbol/book');
    const articles = (await (
      await fetch(`${BASE}/shopping/articles`, { headers: { cookie: ownerCookie } })
    ).json()) as { name: string; icon: string | null }[];
    expect(articles).toContainEqual(
      expect.objectContaining({ name: 'Wanderkarte', icon: 'symbol/book' }),
    );
    await fetch(`${BASE}/shopping/${again.id}`, json('DELETE', {}, ownerCookie));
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

  it('speichert ein eigenes Emoji für den Avatar', async () => {
    const meNow = async () =>
      (await (await fetch(`${BASE}/auth/me`, { headers: { cookie: ownerCookie } })).json()) as {
        user: { emoji: string | null };
      };
    expect((await meNow()).user.emoji).toBeNull();

    const set = await fetch(`${BASE}/auth/me`, json('PATCH', { emoji: '👩‍🍳' }, ownerCookie));
    expect(set.status).toBe(204);
    expect((await meNow()).user.emoji).toBe('👩‍🍳');
    const members = (await (
      await fetch(`${BASE}/household/members`, { headers: { cookie: ownerCookie } })
    ).json()) as { displayName: string; emoji: string | null }[];
    expect(members.find((m) => m.displayName === 'Alex')?.emoji).toBe('👩‍🍳');

    expect(
      (await fetch(`${BASE}/auth/me`, json('PATCH', { emoji: 'Bär' }, ownerCookie))).status,
    ).toBe(400);
    expect(
      (await fetch(`${BASE}/auth/me`, json('PATCH', { emoji: null }, ownerCookie))).status,
    ).toBe(204);
    expect((await meNow()).user.emoji).toBeNull();
  });

  it('speichert eine eigene Primärfarbe', async () => {
    const meNow = async () =>
      (await (await fetch(`${BASE}/auth/me`, { headers: { cookie: ownerCookie } })).json()) as {
        user: { accentColor: string | null };
      };
    expect((await meNow()).user.accentColor).toBeNull();

    const set = await fetch(
      `${BASE}/auth/me`,
      json('PATCH', { accentColor: '#2F6FD0' }, ownerCookie),
    );
    expect(set.status).toBe(204);
    expect((await meNow()).user.accentColor).toBe('#2f6fd0');

    for (const bad of ['blau', '#12345', 'rgb(1,2,3)']) {
      expect(
        (await fetch(`${BASE}/auth/me`, json('PATCH', { accentColor: bad }, ownerCookie))).status,
      ).toBe(400);
    }
    expect(
      (await fetch(`${BASE}/auth/me`, json('PATCH', { accentColor: null }, ownerCookie))).status,
    ).toBe(204);
    expect((await meNow()).user.accentColor).toBeNull();
  });

  it('ändert Name, E-Mail und Passwort und meldet andere Geräte ab', async () => {
    const login = async (email: string, password: string) =>
      fetch(`${BASE}/auth/login`, json('POST', { email, password }));
    const other = sessionCookie(await login('sam@example.test', 'noch-ein-passwort'));
    const current = sessionCookie(await login('sam@example.test', 'noch-ein-passwort'));

    expect(
      (
        await fetch(
          `${BASE}/auth/me`,
          json('PATCH', { displayName: 'Samira', email: 'SAMIRA@example.test' }, current),
        )
      ).status,
    ).toBe(204);
    expect(
      (await fetch(`${BASE}/auth/me`, json('PATCH', { email: 'alex@example.test' }, current)))
        .status,
    ).toBe(409);

    // Falsches bisheriges Passwort
    expect(
      (
        await fetch(
          `${BASE}/auth/password`,
          json('POST', { currentPassword: 'falsch', newPassword: 'ein-neues-passwort' }, current),
        )
      ).status,
    ).toBe(401);
    expect(
      (
        await fetch(
          `${BASE}/auth/password`,
          json(
            'POST',
            { currentPassword: 'noch-ein-passwort', newPassword: 'ein-neues-passwort' },
            current,
          ),
        )
      ).status,
    ).toBe(204);

    // Diese Sitzung bleibt, das andere Gerät ist abgemeldet
    expect((await fetch(`${BASE}/auth/me`, { headers: { cookie: current } })).status).toBe(200);
    expect((await fetch(`${BASE}/auth/me`, { headers: { cookie: other } })).status).toBe(401);
    expect((await login('samira@example.test', 'ein-neues-passwort')).status).toBe(204);
  });

  it('lässt einen Haushalt verlassen, aber nie den letzten', async () => {
    const me = async () =>
      (await (await fetch(`${BASE}/auth/me`, { headers: { cookie: ownerCookie } })).json()) as {
        households: { id: string; name: string }[];
      };
    const leave = (householdId: string) =>
      fetch(`${BASE}/household/leave`, json('POST', { householdId }, ownerCookie));
    const ferienhaus = (await me()).households.find((h) => h.name === 'Ferienhaus')!;

    // Alex verwaltet das Ferienhaus allein (Sam ist nur Mitglied): nicht verlassen
    expect((await leave(ferienhaus.id)).status).toBe(400);

    // Eigener neuer Haushalt ohne andere Personen: auch nicht (Daten blieben verwaist)
    await fetch(`${BASE}/household/new`, json('POST', { name: 'Testhaus' }, ownerCookie));
    const testhaus = (await me()).households.find((h) => h.name === 'Testhaus')!;
    expect((await leave(testhaus.id)).status).toBe(400);
    expect((await leave('00000000-0000-4000-8000-000000000000')).status).toBe(404);
  });

  it('bündelt Aufgaben in Projekten und zählt den Fortschritt', async () => {
    const post = async (path: string, body: unknown) =>
      fetch(`${BASE}${path}`, json('POST', body, ownerCookie));
    expect((await post('/projects', { name: '  ' })).status).toBe(400);
    const project = (await (
      await post('/projects', {
        name: 'Garten gestalten',
        color: 'green',
        targetDate: '2027-05-01',
      })
    ).json()) as { id: string; taskCount: number };
    expect(project.taskCount).toBe(0);

    const ids: string[] = [];
    for (const title of ['Beet anlegen', 'Zaun streichen', 'Kompost bauen']) {
      const todo = (await (await post('/todos', { title, projectId: project.id })).json()) as {
        id: string;
        projectId: string;
      };
      expect(todo.projectId).toBe(project.id);
      ids.push(todo.id);
    }
    await fetch(`${BASE}/todos/${ids[0]}`, json('PATCH', { done: true }, ownerCookie));

    const list = (await (
      await fetch(`${BASE}/projects`, { headers: { cookie: ownerCookie } })
    ).json()) as { id: string; taskCount: number; doneCount: number }[];
    expect(list.find((p) => p.id === project.id)).toMatchObject({ taskCount: 3, doneCount: 1 });
    const tasks = (await (
      await fetch(`${BASE}/todos/by-project?projectId=${project.id}`, {
        headers: { cookie: ownerCookie },
      })
    ).json()) as unknown[];
    expect(tasks).toHaveLength(3);

    // Fremdes Projekt wird abgelehnt
    expect(
      (await post('/todos', { title: 'X', projectId: '00000000-0000-4000-8000-000000000000' }))
        .status,
    ).toBe(404);

    // Projekt löschen: Aufgaben bleiben, ohne Projekt
    expect(
      (await fetch(`${BASE}/projects/${project.id}`, json('DELETE', {}, ownerCookie))).status,
    ).toBe(204);
    const todo = (await (
      await fetch(`${BASE}/todos`, { headers: { cookie: ownerCookie } })
    ).json()) as { id: string; projectId: string | null }[];
    expect(todo.find((t) => t.id === ids[1])?.projectId).toBeNull();
  });

  it('zeigt Google Kalender ohne Zugangsdaten als nicht eingerichtet', async () => {
    const res = await fetch(`${BASE}/integrations/google`, { headers: { cookie: ownerCookie } });
    expect(await res.json()).toMatchObject({ configured: false, connected: false });
  });

  describe('Erinnerungen und Kalenderimport', () => {
    type Reminder = {
      id: string;
      kind: string;
      text: string | null;
      fireDate: string;
      fireMinute: number | null;
      fireAt: string;
      slotId: string | null;
      acknowledgedAt: string | null;
      anchor: { type: string; title: string; done: boolean };
    };
    const get = async <T>(path: string, cookie = ownerCookie) =>
      (await (await fetch(`${BASE}${path}`, { headers: { cookie } })).json()) as T;
    const send = (method: string, path: string, body: unknown, cookie = ownerCookie) =>
      fetch(`${BASE}${path}`, json(method, body, cookie));
    let foreign = '';

    beforeAll(async () => {
      // Zweite Sitzung in einem anderen Haushalt: für Berechtigungsprüfungen
      const login = await fetch(
        `${BASE}/auth/login`,
        json('POST', { email: 'alex@example.test', password: 'ein-langes-passwort' }),
      );
      foreign = sessionCookie(login);
      await send('POST', '/household/new', { name: 'Fremder Haushalt' }, foreign);
    });

    it('verschiebt relative Erinnerungen mit dem Termin, feste bleiben', async () => {
      const me = await get<{ user: { id: string } }>('/auth/me');
      const created = await send('POST', '/events', {
        title: 'Geburtstag Oma',
        startsAt: '2027-02-15T00:00:00+01:00',
        endsAt: '2027-02-16T00:00:00+01:00',
        allDay: true,
        participantIds: [me.user.id],
        reminders: [
          { kind: 'RELATIVE', offsetDays: 7, text: 'Geschenk besorgen' },
          { kind: 'RELATIVE', offsetDays: 1, atMinute: 18 * 60, text: 'Geschenk einpacken' },
          { kind: 'RELATIVE', offsetDays: 0, text: 'Gratulieren' },
          { kind: 'ABSOLUTE', date: '2027-01-31' },
        ],
      });
      expect(created.status).toBe(201);
      const event = (await created.json()) as { id: string };
      const before = await get<Reminder[]>(`/reminders?eventId=${event.id}`);
      expect(before.map((r) => [r.text, r.fireDate, r.fireMinute])).toEqual([
        [null, '2027-01-31', null],
        ['Geschenk besorgen', '2027-02-08', null],
        ['Geschenk einpacken', '2027-02-14', 18 * 60],
        ['Gratulieren', '2027-02-15', null],
      ]);

      // Zur Kenntnis nehmen ändert den Termin nicht. Beim Verschieben bleibt es nur, wo sich
      // der Zeitpunkt nicht ändert (feste Erinnerung)
      await send('POST', `/reminders/${before[0]!.id}/acknowledge`, { acknowledged: true });
      const ack = await send('POST', `/reminders/${before[1]!.id}/acknowledge`, {
        acknowledged: true,
      });
      expect(((await ack.json()) as Reminder).acknowledgedAt).not.toBeNull();

      const moved = await send('PUT', `/events/${event.id}`, {
        title: 'Geburtstag Oma',
        startsAt: '2027-02-20T00:00:00+01:00',
        endsAt: '2027-02-21T00:00:00+01:00',
        allDay: true,
        participantIds: [me.user.id],
      });
      expect(moved.status).toBe(200);
      const after = await get<Reminder[]>(`/reminders?eventId=${event.id}`);
      expect(after.map((r) => [r.text, r.fireDate])).toEqual([
        [null, '2027-01-31'],
        ['Geschenk besorgen', '2027-02-13'],
        ['Geschenk einpacken', '2027-02-19'],
        ['Gratulieren', '2027-02-20'],
      ]);
      // Neuer Zeitpunkt: die Erinnerung erscheint wieder; die feste bleibt bestätigt
      expect(after.find((r) => r.text === 'Geschenk besorgen')?.acknowledgedAt).toBeNull();
      expect(after.find((r) => r.kind === 'ABSOLUTE')?.acknowledgedAt).not.toBeNull();

      // Fremder Haushalt sieht und ändert nichts
      expect(await get<Reminder[]>(`/reminders?eventId=${event.id}`, foreign)).toEqual([]);
      expect(
        (
          await send(
            'POST',
            `/reminders/${before[0]!.id}/acknowledge`,
            { acknowledged: true },
            foreign,
          )
        ).status,
      ).toBe(404);
      expect((await send('DELETE', `/reminders/${before[0]!.id}`, {}, foreign)).status).toBe(404);
    });

    it('bindet Erinnerungen an einen bestimmten Termin einer Aufgabe', async () => {
      const created = await send('POST', '/todos', {
        title: 'Steuererklärung',
        slots: [
          { plannedDate: '2027-05-09', startMinute: 10 * 60, durationMinutes: 60 },
          { plannedDate: '2027-05-16', startMinute: 9 * 60, durationMinutes: 60 },
        ],
        reminders: [{ kind: 'RELATIVE', offsetMinutes: 30, slotIndex: 1 }],
      });
      expect(created.status).toBe(201);
      const todo = (await created.json()) as {
        id: string;
        slots: { id: string; plannedDate: string; startMinute: number }[];
      };
      const [first, second] = todo.slots;
      const [reminder] = await get<Reminder[]>(`/reminders?todoId=${todo.id}`);
      expect(reminder).toMatchObject({
        slotId: second!.id,
        fireDate: '2027-05-16',
        fireMinute: 8 * 60 + 30,
      });

      // Zweiten Termin verschieben (Kennung bleibt): Erinnerung wandert mit, bleibt dieselbe
      const patched = await send('PATCH', `/todos/${todo.id}`, {
        slots: [first, { ...second, plannedDate: '2027-05-23', startMinute: 14 * 60 }],
      });
      expect(patched.status).toBe(200);
      const [movedReminder] = await get<Reminder[]>(`/reminders?todoId=${todo.id}`);
      expect(movedReminder).toMatchObject({
        id: reminder!.id,
        fireDate: '2027-05-23',
        fireMinute: 13 * 60 + 30,
      });

      // Abhaken der Aufgabe bestätigt die Erinnerung nicht; Termin entfernen entfernt sie
      await send('PATCH', `/todos/${todo.id}`, { done: true });
      const [stillOpen] = await get<Reminder[]>(`/reminders?todoId=${todo.id}`);
      expect(stillOpen).toMatchObject({ acknowledgedAt: null, anchor: { done: true } });
      await send('PATCH', `/todos/${todo.id}`, { slots: [first] });
      expect(await get<Reminder[]>(`/reminders?todoId=${todo.id}`)).toEqual([]);
    });

    it('legt eigenständige Erinnerungen nur mit Text und Datum an', async () => {
      expect(
        (await send('POST', '/reminders', { kind: 'ABSOLUTE', date: '2027-01-02' })).status,
      ).toBe(400);
      expect(
        (await send('POST', '/reminders', { kind: 'RELATIVE', offsetDays: 1, text: 'Ohne Bezug' }))
          .status,
      ).toBe(400);
      const res = await send('POST', '/reminders', {
        kind: 'ABSOLUTE',
        date: '2027-01-02',
        atMinute: 8 * 60,
        text: 'Rechnung bezahlen',
        color: 'red',
      });
      expect(res.status).toBe(201);
      expect(await res.json()).toMatchObject({
        text: 'Rechnung bezahlen',
        fireDate: '2027-01-02',
        fireAt: '2027-01-02T07:00:00.000Z',
        anchor: { type: 'none' },
      });
      const list = await get<Reminder[]>('/reminders');
      expect(list.some((r) => r.text === 'Rechnung bezahlen')).toBe(true);
      expect(
        (await get<Reminder[]>('/reminders', foreign)).some((r) => r.text === 'Rechnung bezahlen'),
      ).toBe(false);
    });

    it('importiert ICS-Dateien mit Vorschau, ohne Duplikate und mit Erinnerungen', async () => {
      const content = readFileSync(resolve(__dirname, 'fixtures/abfall.ics'), 'utf8');
      const config = {
        content,
        fileName: 'abfall.ics',
        sourceName: 'Müllabfuhr',
        target: 'event',
        allDay: true,
        includePast: true,
        reminders: [{ kind: 'RELATIVE', offsetDays: 1, atMinute: 18 * 60 }],
        categories: [
          {
            key: 'Abholung Biotonne',
            include: true,
            color: 'brown',
            reminderText: 'Biotonne rausstellen',
          },
          { key: 'Restmüll', include: false },
        ],
      };
      expect(
        (await send('POST', '/import/ics/preview', { ...config, content: 'kaputt' })).status,
      ).toBe(400);

      const preview = (await (await send('POST', '/import/ics/preview', config)).json()) as {
        counts: Record<string, number>;
        categories: { key: string; suggestedColor: string | null }[];
        entries: {
          title: string;
          status: string;
          date: string;
          reminders: { fireDate: string; text: string }[];
        }[];
      };
      expect(preview.counts).toMatchObject({ new: 4, excluded: 1, unchanged: 0, invalid: 1 });
      expect(preview.categories.find((c) => c.key === 'Papier')?.suggestedColor).toBe('blue');
      expect(preview.entries[0]).toMatchObject({
        title: 'Abholung Biotonne',
        date: '2027-01-05',
        reminders: [{ fireDate: '2027-01-04', text: 'Biotonne rausstellen' }],
      });
      // Die Vorschau schreibt nichts
      const range = '/events?from=2027-01-01T00:00:00Z&to=2027-04-01T00:00:00Z';
      type Ev = {
        id: string;
        title: string;
        allDay: boolean;
        color: string | null;
        source: string;
      };
      const imported = async () => (await get<Ev[]>(range)).filter((e) => e.source === 'import');
      expect(await imported()).toEqual([]);

      const first = (await (await send('POST', '/import/ics', config)).json()) as Record<
        string,
        number
      >;
      expect(first).toMatchObject({ created: 4, updated: 0, skipped: 1 });
      const events = await imported();
      expect(events).toHaveLength(4);
      expect(events.every((e) => e.allDay && e.source === 'import')).toBe(true);
      expect(events.find((e) => e.title === 'Abholung Biotonne')?.color).toBe('brown');
      const bio = events.find((e) => e.title === 'Abholung Biotonne')!;
      const [bioReminder] = await get<Reminder[]>(`/reminders?eventId=${bio.id}`);
      expect(bioReminder).toMatchObject({
        text: 'Biotonne rausstellen',
        fireDate: '2027-01-04',
        fireMinute: 18 * 60,
      });

      // Gleiche Datei noch einmal: nichts doppelt
      const again = (await (await send('POST', '/import/ics', config)).json()) as Record<
        string,
        number
      >;
      expect(again).toMatchObject({ created: 0, updated: 0, unchanged: 4 });
      expect(await imported()).toHaveLength(4);

      // Geänderter Eintrag wird erkannt und nach Bestätigung aktualisiert; Erinnerung wandert mit
      const changed = {
        ...config,
        content: content
          .replace('DTSTART;VALUE=DATE:20270108', 'DTSTART;VALUE=DATE:20270109')
          .replace('Altpapier', 'Altpapier (Blaue Tonne)'),
      };
      const changedPreview = (await (
        await send('POST', '/import/ics/preview', changed)
      ).json()) as {
        counts: Record<string, number>;
      };
      expect(changedPreview.counts).toMatchObject({ changed: 1, unchanged: 3 });
      const updated = (await (await send('POST', '/import/ics', changed)).json()) as Record<
        string,
        number
      >;
      expect(updated).toMatchObject({ created: 0, updated: 1, unchanged: 3 });
      const titles = (await imported()).map((e) => e.title);
      expect(titles).toContain('Altpapier (Blaue Tonne)');
      expect(titles).toHaveLength(4);

      // Anderer Haushalt: eigener, getrennter Import
      const foreignPreview = (await (
        await send('POST', '/import/ics/preview', config, foreign)
      ).json()) as {
        counts: Record<string, number>;
      };
      expect(foreignPreview.counts.new).toBe(4);

      // Nur Aufgabe: fällig am Tag, ohne Termin; Termin + Aufgabe: Aufgabe mit Termin
      type Task = { title: string; dueDate: string | null; slots: { plannedDate: string }[] };
      const asTasks = await send('POST', '/import/ics', { ...config, target: 'task' }, foreign);
      expect(((await asTasks.json()) as Record<string, number>).created).toBe(4);
      const foreignBio = (await get<Task[]>('/todos', foreign)).find(
        (t) => t.title === 'Abholung Biotonne',
      );
      expect(foreignBio).toMatchObject({ dueDate: '2027-01-05', slots: [] });
      const asBoth = await send('POST', '/import/ics', { ...config, target: 'both' });
      expect(((await asBoth.json()) as Record<string, number>).created).toBe(4);
      const bothBio = (await get<Task[]>('/todos')).find((t) => t.title === 'Abholung Biotonne');
      expect(bothBio).toMatchObject({ slots: [{ plannedDate: '2027-01-05' }] });

      const sources = await get<{ name: string; events: number }[]>('/import/sources');
      expect(sources).toEqual([expect.objectContaining({ name: 'Müllabfuhr', events: 4 })]);
    });

    it('übernimmt Erinnerungen alter Art und hält Bestätigt und Erledigt getrennt', async () => {
      const todo = (await (
        await send('POST', '/todos', { title: 'Biotonne', kind: 'REMINDER', dueDate: '2027-03-01' })
      ).json()) as { id: string };
      const added = await send('POST', '/reminders', {
        kind: 'RELATIVE',
        offsetDays: 0,
        todoId: todo.id,
      });
      expect(added.status).toBe(201);
      const reminder = (await added.json()) as Reminder;
      expect(reminder).toMatchObject({
        fireDate: '2027-03-01',
        anchor: { type: 'task', title: 'Biotonne' },
      });
      await send('POST', `/reminders/${reminder.id}/acknowledge`, { acknowledged: true });
      const after = await get<{ id: string; done: boolean }[]>('/todos');
      expect(after.find((t) => t.id === todo.id)?.done).toBe(false);
    });
  });

  describe('Ort je Termin und Erinnerung für Personen', () => {
    const send = async <T>(method: string, path: string, body: unknown) => {
      const res = await fetch(`${BASE}${path}`, json(method, body, ownerCookie));
      return { status: res.status, body: (await res.json()) as T };
    };
    type Slot = { id: string; plannedDate: string; location: string | null };
    type Task = { id: string; slots: Slot[] };

    it('speichert den Ort je Termin und behält ihn, wenn er beim Ändern fehlt', async () => {
      const day = { startMinute: 600, durationMinutes: 60 };
      const created = await send<Task>('POST', '/todos', {
        title: 'Material holen',
        slots: [
          { plannedDate: '2027-03-01', ...day, location: 'Baumarkt' },
          { plannedDate: '2027-03-02', ...day },
        ],
      });
      expect(created.body.slots.map((s) => s.location)).toEqual(['Baumarkt', null]);
      const [first, second] = created.body.slots;
      const moved = await send<Task>('PATCH', `/todos/${created.body.id}`, {
        slots: [
          { id: first!.id, plannedDate: '2027-03-05', ...day },
          { id: second!.id, plannedDate: '2027-03-02', ...day, location: 'Garage' },
        ],
      });
      expect(moved.body.slots.map((s) => [s.plannedDate, s.location])).toEqual([
        ['2027-03-02', 'Garage'],
        ['2027-03-05', 'Baumarkt'],
      ]);
    });

    it('merkt sich bei eigenständigen Erinnerungen, für wen sie sind', async () => {
      const me = (await (
        await fetch(`${BASE}/auth/me`, { headers: { cookie: ownerCookie } })
      ).json()) as { user: { id: string } };
      const rule = { kind: 'ABSOLUTE', date: '2027-03-01', text: 'Filter wechseln' };
      const created = await send<{ id: string; personIds: string[] }>('POST', '/reminders', {
        ...rule,
        personIds: [me.user.id],
      });
      expect(created.body.personIds).toEqual([me.user.id]);
      // Ohne Angabe bleibt die Zuordnung
      const same = await send<{ personIds: string[] }>(
        'PATCH',
        `/reminders/${created.body.id}`,
        rule,
      );
      expect(same.body.personIds).toEqual([me.user.id]);
      // Fremde Personen werden abgelehnt
      const foreign = await send('POST', '/reminders', {
        ...rule,
        personIds: ['00000000-0000-4000-8000-000000000000'],
      });
      expect(foreign.status).toBe(400);
    });
  });

  describe('Eintrag mit mehreren Terminen', () => {
    type Ev = { id: string; title: string; location: string | null; groupId: string | null };
    type Entry = { events: Ev[]; reminders: { eventId: string; offsetMinutes: number | null }[] };
    const get = async <T>(path: string) =>
      (await (await fetch(`${BASE}${path}`, { headers: { cookie: ownerCookie } })).json()) as T;
    const save = (body: unknown) => fetch(`${BASE}/events/entry`, json('PUT', body, ownerCookie));
    const at = (day: string, hour: number) => ({
      startsAt: `${day}T${String(hour).padStart(2, '0')}:00:00.000Z`,
      endsAt: `${day}T${String(hour + 1).padStart(2, '0')}:00:00.000Z`,
    });
    const remind = (offsetMinutes: number) => [{ kind: 'RELATIVE', offsetMinutes }];

    it('bearbeitet alle Termine gemeinsam, Ort und Erinnerung je Termin', async () => {
      const me = await get<{ user: { id: string } }>('/auth/me');
      const common = { title: 'Sofa aussuchen', participantIds: [me.user.id] };
      const res = await save({
        ...common,
        events: [
          { ...at('2027-04-01', 14), location: 'Koblenz', reminders: remind(30) },
          { ...at('2027-04-05', 10), location: 'Bonn', reminders: remind(60) },
        ],
      });
      expect(res.status).toBe(200);
      const [first, second] = (await res.json()) as Ev[];
      expect(first!.groupId).toBeTruthy();
      expect(second!.groupId).toBe(first!.groupId);

      // Von jedem Termin aus derselbe Eintrag
      const entry = await get<Entry>(`/events/${second!.id}/entry`);
      expect(entry.events.map((e) => e.location)).toEqual(['Koblenz', 'Bonn']);
      expect(entry.reminders.map((r) => [r.eventId, r.offsetMinutes])).toEqual([
        [first!.id, 30],
        [second!.id, 60],
      ]);

      // Checkliste gilt für den Eintrag und bleibt, wenn ihr Termin wegfällt
      await fetch(
        `${BASE}/todos`,
        json('POST', { title: 'Stoffmuster', eventId: first!.id }, ownerCookie),
      );
      const listed = await get<unknown[]>(`/todos/by-event?eventId=${second!.id}`);
      expect(listed).toHaveLength(1);

      // Umbenennen gilt für alle, ein Termin fällt weg, ein neuer kommt dazu
      const changed = await save({
        ...common,
        id: second!.id,
        title: 'Sofa kaufen',
        events: [
          { id: second!.id, ...at('2027-04-05', 10), location: 'Bonn' },
          at('2027-04-09', 9),
        ],
      });
      const after = (await changed.json()) as Ev[];
      expect(after.map((e) => e.title)).toEqual(['Sofa kaufen', 'Sofa kaufen']);
      expect(after[0]!.id).toBe(second!.id);
      expect(
        (await fetch(`${BASE}/events/${first!.id}/entry`, { headers: { cookie: ownerCookie } }))
          .status,
      ).toBe(404);
      expect(await get<unknown[]>(`/todos/by-event?eventId=${after[1]!.id}`)).toHaveLength(1);

      // Nur noch einer übrig: wieder ein einzelner Termin
      const single = (await (
        await save({
          ...common,
          id: second!.id,
          events: [{ id: second!.id, ...at('2027-04-05', 10) }],
        })
      ).json()) as Ev[];
      expect(single.map((e) => e.groupId)).toEqual([null]);
    });

    it('lehnt Termine ab, die nicht zum Eintrag gehören, und löscht alle zusammen', async () => {
      const me = await get<{ user: { id: string } }>('/auth/me');
      const common = { title: 'Handwerker', participantIds: [me.user.id] };
      const [one] = (await (
        await save({ ...common, events: [at('2027-05-01', 8)] })
      ).json()) as Ev[];
      const [a, b] = (await (
        await save({ ...common, events: [at('2027-05-02', 8), at('2027-05-03', 8)] })
      ).json()) as Ev[];
      const mixed = await save({
        ...common,
        id: a!.id,
        events: [{ id: one!.id, ...at('2027-05-01', 8) }],
      });
      expect(mixed.status).toBe(400);
      const gone = await fetch(`${BASE}/events/${a!.id}/entry`, json('DELETE', {}, ownerCookie));
      expect(gone.status).toBe(204);
      const left = await get<Ev[]>('/events?from=2027-05-01T00:00:00Z&to=2027-05-04T00:00:00Z');
      expect(left.map((e) => e.id)).toEqual([one!.id]);
      expect(left.some((e) => e.id === b!.id)).toBe(false);
    });
  });

  describe('KI-Assistent', () => {
    type Reply = {
      reply: string;
      available: boolean;
      status: string;
      actions: { tool: string; label: string; ok: boolean }[];
      invalidate: string[];
    };
    type Todo = {
      id: string;
      title: string;
      source: string;
      assigneeIds: string[];
      slots: { plannedDate: string; startMinute: number | null }[];
    };
    const get = async <T>(path: string, cookie = ownerCookie) =>
      (await (await fetch(`${BASE}${path}`, { headers: { cookie } })).json()) as T;
    const ask = async (message: string, cookie = ownerCookie) => {
      const res = await fetch(`${BASE}/ai/chat`, json('POST', { message }, cookie));
      expect(res.status).toBe(200);
      return (await res.json()) as Reply;
    };
    const berlinDay = (offsetDays: number) =>
      new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin' }).format(
        new Date(Date.now() + offsetDays * 86_400_000),
      );

    it('schickt strikte Werkzeuge ohne Speicherung und mit Schlüssel nur an OpenAI', async () => {
      openAiHandler = () => [fakeMessage('Hallo! Wie kann ich helfen?')];
      openAiRequests.length = 0;
      const reply = await ask('Hallo');
      expect(reply).toMatchObject({ available: true, status: 'question', actions: [] });
      const [request] = openAiRequests;
      expect(request?.authorization).toBe('Bearer sk-test-nicht-echt');
      expect(request?.body.store).toBe(false);
      expect(request?.body.tools.length).toBeGreaterThan(5);
      expect(request?.body.tools.every((t) => t.strict)).toBe(true);
      expect(request?.body.instructions).toContain(berlinDay(0));
      expect(JSON.stringify(reply)).not.toContain('sk-test');
    });

    it('setzt mehrere Artikel auf die Einkaufsliste', async () => {
      openAiHandler = (body) => {
        const outputs = toolOutputs(body);
        if (outputs.length === 0) return [fakeCall('list_shopping_lists', {}, 'lists')];
        if (outputs.length === 1) {
          const lists = outputs[0]!['lists'] as { id: string }[];
          return [
            fakeCall(
              'add_shopping_items',
              {
                list_id: lists[0]!.id,
                items: [
                  { name: 'Milch', quantity: '2 l' },
                  { name: 'Butter', quantity: null },
                  { name: 'Brot', quantity: null },
                ],
              },
              'add',
            ),
          ];
        }
        return [fakeMessage('Milch, Butter und Brot stehen auf der Einkaufsliste.')];
      };
      const reply = await ask('Setze Milch, Butter und Brot auf die Einkaufsliste.');
      expect(reply.status).toBe('done');
      expect(reply.actions).toEqual([
        expect.objectContaining({ tool: 'add_shopping_items', ok: true }),
      ]);
      expect(reply.invalidate).toContain('shopping');
      const [list] = await get<{ id: string }[]>('/shopping/lists');
      const items = await get<{ name: string; quantity: string | null }[]>(
        `/shopping?list=${list!.id}`,
      );
      expect(items).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ name: 'Milch', quantity: '2 l' }),
          expect.objectContaining({ name: 'Butter' }),
          expect.objectContaining({ name: 'Brot' }),
        ]),
      );
    });

    it('legt eine Aufgabe für morgen an und führt doppelte Aufrufe nur einmal aus', async () => {
      const args = {
        title: 'Wohnzimmer aufräumen',
        notes: null,
        people: ['ich'],
        date: berlinDay(1),
        start_time: null,
        duration_minutes: null,
        location: null,
        due_date: null,
      };
      openAiHandler = (body) =>
        toolOutputs(body).length === 0
          ? [fakeCall('create_task', args, 'a'), fakeCall('create_task', args, 'b')]
          : [fakeMessage('Erledigt: Wohnzimmer aufräumen steht für morgen bei dir.')];
      const reply = await ask(
        'Erstelle für morgen eine Aufgabe, dass ich das Wohnzimmer aufräumen muss.',
      );
      expect(reply.status).toBe('done');
      expect(reply.invalidate).toEqual(expect.arrayContaining(['todos', 'events']));
      const me = await get<{ user: { id: string } }>('/auth/me');
      const tasks = (await get<Todo[]>('/todos')).filter((t) => t.title === 'Wohnzimmer aufräumen');
      expect(tasks).toHaveLength(1);
      expect(tasks[0]).toMatchObject({
        source: 'AI',
        assigneeIds: [me.user.id],
        slots: [expect.objectContaining({ plannedDate: berlinDay(1), startMinute: null })],
      });
    });

    it('verschiebt einen Termin und verweist auf das echte Objekt, bis es gelöscht ist', async () => {
      type Ref = { type: string; id: string; action: string; title: string };
      type Resolved = { type: string; id: string; event: { startsAt: string } | null };
      const me = await get<{ user: { id: string } }>('/auth/me');
      const event = (await (
        await fetch(
          `${BASE}/events`,
          json(
            'POST',
            {
              title: 'Sofa aussuchen',
              location: 'Bonn',
              startsAt: '2027-06-01T10:00:00Z',
              endsAt: '2027-06-01T11:30:00Z',
              participantIds: [me.user.id],
            },
            ownerCookie,
          ),
        )
      ).json()) as { id: string };
      const args = {
        event_id: event.id,
        date: '2027-06-02',
        start_time: '15:00',
        end_time: null,
        location: null,
      };
      openAiHandler = (body) =>
        toolOutputs(body).length === 0
          ? [fakeCall('update_event', args, 'move')]
          : [fakeMessage('Ist auf 15 Uhr verschoben.')];
      const reply = (await ask('Verschieb das Sofa auf den 2. Juni um 15 Uhr')) as Reply & {
        references: Ref[];
        resolved: Resolved[];
      };
      expect(reply.references).toEqual([
        { type: 'event', id: event.id, action: 'updated', title: 'Sofa aussuchen' },
      ]);
      // 15 Uhr Sommerzeit, Dauer und Ort bleiben
      expect(reply.resolved[0]!.event).toMatchObject({
        startsAt: '2027-06-02T13:00:00.000Z',
        endsAt: '2027-06-02T14:30:00.000Z',
        location: 'Bonn',
      });

      const resolve = async (cookie: string) =>
        (await (
          await fetch(
            `${BASE}/ai/references`,
            json('POST', { references: [{ type: 'event', id: event.id }] }, cookie),
          )
        ).json()) as Resolved[];
      expect((await resolve(ownerCookie))[0]!.event).not.toBeNull();
      // In einem anderen Haushalt gibt es das Objekt nicht
      const login = await fetch(
        `${BASE}/auth/login`,
        json('POST', { email: 'alex@example.test', password: 'ein-langes-passwort' }),
      );
      const foreign = sessionCookie(login);
      await fetch(`${BASE}/household/new`, json('POST', { name: 'Verweis-Haushalt' }, foreign));
      expect((await resolve(foreign))[0]!.event).toBeNull();

      await fetch(`${BASE}/events/${event.id}`, json('DELETE', {}, ownerCookie));
      expect((await resolve(ownerCookie))[0]!.event).toBeNull();
    });

    it('lehnt ungültige Parameter und fremde Daten ab, ohne etwas anzulegen', async () => {
      // Aufgabe in einem anderen Haushalt
      const login = await fetch(
        `${BASE}/auth/login`,
        json('POST', { email: 'alex@example.test', password: 'ein-langes-passwort' }),
      );
      const foreign = sessionCookie(login);
      await fetch(`${BASE}/household/new`, json('POST', { name: 'KI-Fremdhaushalt' }, foreign));
      const foreignTask = (await (
        await fetch(`${BASE}/todos`, json('POST', { title: 'Fremde Aufgabe' }, foreign))
      ).json()) as Todo;

      let seen: Record<string, unknown>[] = [];
      openAiHandler = (body) => {
        const outputs = toolOutputs(body);
        if (outputs.length === 0) {
          return [
            fakeCall(
              'create_task',
              {
                title: 'Ungültig geplant',
                notes: null,
                people: null,
                date: 'morgen',
                start_time: null,
                duration_minutes: null,
                location: null,
                due_date: null,
              },
              'bad',
            ),
            fakeCall(
              'schedule_task',
              {
                task_id: foreignTask.id,
                date: berlinDay(2),
                start_time: '10:00',
                duration_minutes: 60,
                location: null,
                mode: 'replace',
              },
              'foreign',
            ),
            fakeCall('assign_task', { task_id: foreignTask.id, people: ['Unbekannt'] }, 'who'),
          ];
        }
        seen = outputs;
        return [fakeMessage('Das hat leider nicht geklappt.')];
      };
      const reply = await ask('Mach mal was Ungültiges');
      expect(reply.status).toBe('answer');
      expect(reply.actions.map((a) => a.ok)).toEqual([false, false, false]);
      expect(reply.invalidate).toEqual([]);
      expect(seen.every((o) => typeof o['error'] === 'string')).toBe(true);
      expect((await get<Todo[]>('/todos')).some((t) => t.title === 'Ungültig geplant')).toBe(false);
      const after = (await get<Todo[]>('/todos', foreign)).find((t) => t.id === foreignTask.id);
      expect(after?.slots).toEqual([]);
    });
  });

  describe('Rezepte und Wochenplan', () => {
    type Content = {
      title: string;
      servings: number;
      ingredients: { id: string; name: string; amount: number | null; articleId: string | null }[];
      steps: { content: Record<string, unknown>[] }[];
    };
    type Recipe = {
      id: string;
      content: Content;
      imageId: string | null;
      imageJob: { status: string } | null;
      revision: number;
    };
    type Entry = {
      id: string;
      date: string;
      servings: number;
      recipeId: string | null;
      recipe: Content;
      outdated: boolean;
      shoppingListId: string | null;
      skipped: string[];
      included: string[];
    };
    type Item = { id: string; name: string; quantity: string | null; done: boolean };
    type DraftDay = {
      date: string;
      servings: number;
      meal: { recipeId: string | null; recipe: Content } | null;
    };

    const week = ['2027-03-01', '2027-03-02', '2027-03-03', '2027-03-04', '2027-03-05'];
    const call = (method: string, path: string, body: unknown = {}, cookie = ownerCookie) =>
      fetch(`${BASE}${path}`, json(method, body, cookie));
    const get = async <T>(path: string, cookie = ownerCookie) =>
      (await (await fetch(`${BASE}${path}`, { headers: { cookie } })).json()) as T;
    const send = async <T>(method: string, path: string, body: unknown = {}) => {
      const res = await call(method, path, body);
      const data = (await res.json()) as T;
      if (!res.ok) throw new Error(`${res.status} ${JSON.stringify(data)}`);
      return data;
    };
    const plan = (cookie = ownerCookie) =>
      get<Entry[]>(`/meal-plans?from=${week[0]}&to=2027-03-07`, cookie);
    /** Übernommenen Plan bearbeiten wie die App: alles als Entwurf, geändert wieder übernehmen */
    const editPlan = async (
      change: (days: { entryId: string; date: string; servings: number }[]) => unknown[],
      extra: Record<string, unknown> = {},
    ) => {
      const entries = await plan();
      return send<{ entries: Entry[] }>('POST', '/meal-plans/adopt', {
        draftId: crypto.randomUUID(),
        shoppingListId: entries.find((e) => e.shoppingListId)?.shoppingListId ?? null,
        base: entries.map((e) => e.id),
        days: change(entries.map(({ id, date, servings }) => ({ entryId: id, date, servings }))),
        ...extra,
      });
    };
    const newList = async (name: string) =>
      (await send<{ id: string }>('POST', '/shopping/lists', { name })).id;
    const items = async (list: string) => {
      const all = await get<Item[]>(`/shopping?list=${list}`);
      return Object.fromEntries(all.filter((i) => !i.done).map((i) => [i.name, i.quantity]));
    };

    const content = (title: string, lines: [string, number | null, string][], servings = 4) => ({
      title,
      servings,
      totalMinutes: 30,
      ingredients: lines.map(([name, amount, unit], i) => ({ id: `z${i}`, name, amount, unit })),
      steps: [
        {
          id: 's1',
          content: [
            { type: 'text', value: 'Koche ' },
            { type: 'ingredient', ingredientId: 'z0' },
          ],
        },
      ],
    });

    /** Antwort des nachgebildeten Modells auf eine Rezept-Anfrage */
    const aiRecipe = (title: string, main = 'Reis') => ({
      title,
      description: 'Schnell und cremig.',
      total_minutes: 25,
      prep_minutes: null,
      cook_minutes: null,
      kcal_per_serving: 600,
      diet: 'vegetarian',
      ingredients: [
        { key: 'a', name: main, amount: 300, unit: 'g', note: null, scalable: true },
        { key: 'b', name: 'Kochsahne', amount: 200, unit: 'ml', note: null, scalable: true },
        { key: 'c', name: 'Salz', amount: null, unit: 'none', note: null, scalable: true },
      ],
      steps: [
        {
          title: 'Reis kochen',
          parts: [
            { text: 'Koche ', ingredient: null, amount: null, mention: false, label: null },
            { text: null, ingredient: 'a', amount: null, mention: false, label: null },
            { text: ' mit ', ingredient: null, amount: null, mention: false, label: null },
            { text: null, ingredient: 'b', amount: 150, mention: false, label: null },
          ],
        },
      ],
    });
    const wish = (body: FakeOpenAiRequest) => body.input as unknown as string;
    /** Plan: jeder angefragte Tag ein Gericht; das erste ist ein vorhandenes Rezept, falls es eins gibt */
    const planner = (body: FakeOpenAiRequest) => {
      const text = wish(body);
      if (body.text?.format?.name === 'rezept') {
        const title = /Gericht: (.*)/.exec(text)?.[1] ?? 'Ersatzgericht';
        return [fakeMessage(JSON.stringify(aiRecipe(title)))];
      }
      const days = [...text.matchAll(/, (\d{4}-\d\d-\d\d): (\d+) Portionen/g)];
      return [
        fakeMessage(
          JSON.stringify({
            meals: days.map(([, date, servings], i) => ({
              date,
              servings: Number(servings),
              existing: i === 0 && text.includes('\nr1: ') ? 'r1' : null,
              title: `Gericht ${i + 1}`,
              idea: 'lecker',
              diet: 'vegetarian',
              minutes: 30,
            })),
          }),
        ),
      ];
    };

    it('verwaltet Rezepte und ordnet Zutaten dem Katalog zu', async () => {
      const recipe = await send<Recipe>(
        'POST',
        '/recipes',
        content('Reistopf', [
          ['Reis', 300, 'g'],
          ['Paprikas', 2, 'piece'],
          ['Salz', null, 'none'],
        ]),
      );
      expect(recipe.content.ingredients[0]!.articleId).toBe('rice');

      const bad = content('Kaputt', [['Reis', 1, 'g']]);
      bad.steps[0]!.content[1] = { type: 'ingredient', ingredientId: 'fehlt' };
      expect((await call('POST', '/recipes', bad)).status).toBe(400);

      const copy = await send<Recipe>('POST', `/recipes/${recipe.id}/duplicate`);
      expect(copy.content.title).toBe('Reistopf (Kopie)');
      expect((await call('DELETE', `/recipes/${copy.id}`)).status).toBe(204);
      expect(await get<unknown[]>('/recipes')).toHaveLength(1);
    });

    it('speichert Bilder verkleinert und nur für den eigenen Haushalt', async () => {
      const [recipe] = await get<{ id: string }[]>('/recipes');
      const photo = await sharp({
        create: { width: 3000, height: 2000, channels: 3, background: '#4a6' },
      })
        .png()
        .toBuffer();
      const saved = await send<Recipe>('PUT', `/recipes/${recipe!.id}/image`, {
        data: photo.toString('base64'),
      });
      const url = `${BASE}/recipe-images/${saved.imageId}`;
      const res = await fetch(url, { headers: { cookie: ownerCookie } });
      expect(res.headers.get('content-type')).toBe('image/jpeg');
      const meta = await sharp(Buffer.from(await res.arrayBuffer())).metadata();
      expect(meta.width).toBe(1600);
      expect((await fetch(url)).status).toBe(401);
      expect(
        (await call('PUT', `/recipes/${recipe!.id}/image`, { data: 'a2VpbiBCaWxk' })).status,
      ).toBe(400);

      openAiRequests.length = 0;
      await send('POST', `/recipes/${recipe!.id}/image/generate`);
      await expect
        .poll(async () => (await get<Recipe>(`/recipes/${recipe!.id}`)).imageJob, { timeout: 8000 })
        .toBeNull();
      expect((await get<Recipe>(`/recipes/${recipe!.id}`)).imageId).not.toBe(saved.imageId);
      expect(openAiRequests).toHaveLength(1);
      expect(openAiRequests[0]!.body.prompt).toContain('Reistopf');
    });

    it('merkt sich Vorgaben und die Standardliste, auch wenn die Liste gelöscht wird', async () => {
      const defaults = await get<Record<string, unknown>>('/meal-plans/settings');
      const listId = await newList('Nur kurz');
      const saved = await send<Record<string, unknown>>('PUT', '/meal-plans/settings', {
        ...defaults,
        restrictions: ['Soja vermeiden'],
        maxMeatDishes: 3,
        shoppingListId: listId,
      });
      expect(saved).toMatchObject({ shoppingListId: listId, restrictions: ['Soja vermeiden'] });
      await call('DELETE', `/shopping/lists/${listId}`);
      expect(await get('/meal-plans/settings')).toMatchObject({
        shoppingListId: null,
        restrictions: ['Soja vermeiden'],
      });
    });

    it('erzeugt einen Entwurf aus Vorgaben und Wünschen, ohne etwas zu speichern', async () => {
      openAiHandler = planner;
      openAiRequests.length = 0;
      const before = await get<unknown[]>('/recipes');
      const { days } = await send<{ days: DraftDay[] }>('POST', '/meal-plans/generate', {
        from: week[0],
        to: '2027-03-07',
        days: week.slice(0, 3).map((date) => ({ date, servings: 4 })),
        wishes: 'Bitte vegetarisch',
      });
      expect(days.map((d) => d.meal?.recipe.title)).toEqual(['Reistopf', 'Gericht 2', 'Gericht 3']);
      expect(days[0]!.meal!.recipeId).not.toBeNull();
      expect(days[1]!.meal!.recipeId).toBeNull();
      expect(days[1]!.meal!.recipe.steps[0]).toMatchObject({ title: 'Reis kochen' });
      // 150 von 200 ml
      expect(days[1]!.meal!.recipe.steps[0]!.content[3]).toMatchObject({ share: 0.75 });
      const [outline] = openAiRequests;
      expect(outline!.body.instructions).toContain('Soja vermeiden');
      expect(wish(outline!.body)).toContain('Bitte vegetarisch');
      expect(await get('/recipes')).toEqual(before);
      expect(await plan()).toEqual([]);
      expect(await get('/meal-plans/settings')).not.toHaveProperty('wishes');
    });

    it('verlangt eine neue Antwort, wenn ein Rezept gegen Verbote verstößt', async () => {
      let tries = 0;
      openAiHandler = () => [
        fakeMessage(JSON.stringify(aiRecipe('Pfanne', ++tries === 1 ? 'Sojasoße' : 'Nudeln'))),
      ];
      const meal = await send<{ recipe: Content }>('POST', '/meal-plans/replace', {
        date: week[0],
        servings: 2,
        mode: 'replace',
        instruction: 'mit Sojasoße',
        current: null,
        others: ['Reistopf'],
      });
      expect(tries).toBe(2);
      expect(meal.recipe.ingredients[0]!.name).toBe('Nudeln');
      expect(meal.recipe.servings).toBe(2);
    });

    it('übernimmt einen Entwurf genau einmal, auch bei doppelter Anfrage', async () => {
      const listId = await newList('Wochenplan');
      await send('POST', '/shopping', { listId, name: 'Reis', quantity: '1 kg' });
      await send('POST', '/shopping', { listId, name: 'Klopapier' });
      const [known] = await get<{ id: string }[]>('/recipes');
      const body = {
        draftId: '6a0a2f4e-7a0e-4f0c-9a53-0d6a1f1f0001',
        shoppingListId: listId,
        days: [
          { date: week[0], servings: 2, recipeId: known!.id },
          {
            date: week[1],
            servings: 4,
            recipe: content('Sahnereis', [
              ['Reis', 200, 'g'],
              ['Kochsahne', 200, 'ml'],
              ['Salz', null, 'none'],
            ]),
          },
          {
            date: week[2],
            servings: 8,
            recipe: content('Rahmpfanne', [
              ['Kochsahne', 125, 'ml'],
              ['laktosefreie Kochsahne', 100, 'ml'],
            ]),
          },
        ],
      };
      const [first, second] = await Promise.all([
        send<{ entries: Entry[]; shoppingCount: number }>('POST', '/meal-plans/adopt', body),
        send<{ entries: Entry[] }>('POST', '/meal-plans/adopt', body),
      ]);
      expect(second.entries.map((e) => e.id)).toEqual(first.entries.map((e) => e.id));
      expect(first.shoppingCount).toBe(4);
      // Neue Gerichte stehen nur im Plan, nicht in der Bibliothek
      expect(await get<unknown[]>('/recipes')).toHaveLength(1);
      expect((await plan()).map((e) => e.recipeId)).toEqual([known!.id, null, null]);
      // 150 g + 200 g zu den eigenen 1 kg; Salz gilt als vorrätig
      expect(await items(listId)).toEqual({
        Reis: '1,35 kg',
        Klopapier: null,
        Paprika: '1 Stück',
        Kochsahne: '450 ml',
        'laktosefreie Kochsahne': '200 ml',
      });
    });

    it('speichert ein geplantes Gericht auf Wunsch als Rezept, aber nur einmal', async () => {
      const [, sahnereis] = await plan();
      const path = `/meal-plans/entries/${sahnereis!.id}/recipe`;
      const [a, b] = await Promise.all([send<Recipe>('POST', path), send<Recipe>('POST', path)]);
      expect(a.id).toBe(b.id);
      expect(a.content.title).toBe('Sahnereis');
      expect(await get<unknown[]>('/recipes')).toHaveLength(2);
      expect((await plan())[1]).toMatchObject({ recipeId: a.id, outdated: false });

      // Genau dieses Rezept noch einmal geplant: verknüpfen statt doppelt speichern
      const { entries } = await send<{ entries: Entry[] }>('POST', '/meal-plans/adopt', {
        draftId: crypto.randomUUID(),
        shoppingListId: null,
        days: [{ date: week[4], servings: 2, recipe: a.content }],
      });
      const again = await send<Recipe>('POST', `/meal-plans/entries/${entries[0]!.id}/recipe`);
      expect(again.id).toBe(a.id);
      await editPlan((days) => days.filter((d) => d.date !== week[4]));
      expect((await call('POST', `/meal-plans/entries/${crypto.randomUUID()}/recipe`)).status).toBe(
        404,
      );
    });

    it('bewertet Rezepte je Person und bildet den Durchschnitt', async () => {
      const [recipe] = await get<{ id: string; rating: number | null }[]>('/recipes');
      expect(recipe!.rating).toBeNull();
      const path = `/recipes/${recipe!.id}/rating`;
      type Rated = Recipe & { ratings: { userId: string; stars: number }[] };
      await send('PUT', path, { stars: 2 });
      const rated = await send<Rated>('PUT', path, { stars: 5 });
      expect(rated.ratings.map((r) => r.stars)).toEqual([5]);
      expect(rated.revision).toBe(1);
      expect((await get<{ rating: number }[]>('/recipes'))[0]!.rating).toBe(5);
      expect((await call('PUT', path, { stars: 6 })).status).toBe(400);
      expect((await send<Rated>('PUT', path, { stars: null })).ratings).toEqual([]);
    });

    it('fragt nach, bevor belegte Tage ersetzt werden, und lässt sonst alles unverändert', async () => {
      const recipes = await get<unknown[]>('/recipes');
      const res = await call('POST', '/meal-plans/adopt', {
        draftId: '6a0a2f4e-7a0e-4f0c-9a53-0d6a1f1f0002',
        shoppingListId: null,
        days: [{ date: week[1], servings: 2, recipe: content('Neu', [['Reis', 1, 'g']]) }],
      });
      expect(res.status).toBe(409);
      expect(await res.json()).toMatchObject({ code: 'days_taken' });
      expect(await get('/recipes')).toEqual(recipes);
    });

    it('passt die Einkaufsliste bei Änderungen an und schont Gekauftes und Eigenes', async () => {
      const lists = await get<{ id: string; name: string }[]>('/shopping/lists');
      const listId = lists.find((l) => l.name === 'Wochenplan')!.id;
      const portions = (index: number, servings: number) =>
        editPlan((days) => days.map((d, i) => (i === index ? { ...d, servings } : d)));
      const before = await plan();
      const all = await get<Item[]>(`/shopping?list=${listId}`);
      const id = (name: string) => all.find((i) => i.name === name)!.id;

      // Halbe Portionen am Dienstag: 100 g Reis und 100 ml Sahne weniger
      await portions(1, 2);
      expect(await items(listId)).toMatchObject({ Reis: '1,25 kg', Kochsahne: '350 ml' });
      expect((await plan()).map((e) => e.id)).toEqual(before.map((e) => e.id));

      // Gekauft wird angerechnet: nur der Mehrbedarf kommt neu dazu
      await send('PATCH', `/shopping/${id('laktosefreie Kochsahne')}`, {
        quantity: '200 ml',
        done: true,
      });
      await portions(2, 12);
      expect(await items(listId)).toMatchObject({
        'laktosefreie Kochsahne': '100 ml',
        Kochsahne: '475 ml',
      });

      // Einkaufsliste abwählen und wieder wählen
      await editPlan((days) => days, { shoppingListId: null, moveShopping: true });
      expect(await items(listId)).toEqual({ Reis: '1 kg', Klopapier: null });
      await editPlan((days) => days, { shoppingListId: listId, moveShopping: true });
      expect(await items(listId)).toMatchObject({ Reis: '1,25 kg', Kochsahne: '475 ml' });

      // Von Hand geändert: der Wochenplan fasst die Menge nicht mehr an
      const pepper = (await get<Item[]>(`/shopping?list=${listId}`)).find(
        (i) => i.name === 'Paprika' && !i.done,
      )!;
      await send('PATCH', `/shopping/${pepper.id}`, { quantity: '3 Stück' });
      await editPlan(() => []);
      expect(await plan()).toEqual([]);
      expect(await items(listId)).toEqual({ Reis: '1 kg', Klopapier: null, Paprika: '3 Stück' });
      const bought = await get<Item[]>(`/shopping?list=${listId}`);
      expect(bought.find((i) => i.id === id('laktosefreie Kochsahne'))).toMatchObject({
        done: true,
        quantity: '200 ml',
      });
    });

    it('hält geplante Gerichte fest, wenn sich das Rezept ändert, und tauscht Tage', async () => {
      const recipe = await send<Recipe>('POST', '/recipes', content('Suppe', [['Reis', 100, 'g']]));
      const adopt = async (date: string, servings: number) =>
        (
          await send<{ entries: Entry[] }>('POST', '/meal-plans/adopt', {
            draftId: crypto.randomUUID(),
            shoppingListId: null,
            days: [{ date, servings, recipeId: recipe.id }],
          })
        ).entries[0]!;
      const entry = await adopt(week[3]!, 2);
      await send('PUT', `/recipes/${recipe.id}`, content('Suppe', [['Reis', 900, 'g']]));
      const other = await adopt(week[4]!, 4);
      // Tage tauschen; das zuerst geplante Gericht behält seinen Rezeptstand
      await editPlan(([a, b]) => [
        { ...a, date: week[4] },
        { ...b, date: week[3] },
      ]);
      expect((await plan()).map((e) => [e.id, e.date, e.outdated])).toEqual([
        [other.id, week[3], false],
        [entry.id, week[4], true],
      ]);
      let planned = (await plan())[1];
      expect(planned!.recipe.ingredients[0]!.amount).toBe(100);
      await call('DELETE', `/recipes/${recipe.id}`);
      [planned] = await plan();
      expect(planned).toMatchObject({ recipeId: null, recipe: { title: 'Suppe' } });
    });

    it('trennt Haushalte', async () => {
      const res = await fetch(
        `${BASE}/auth/login`,
        json('POST', { email: 'alex@example.test', password: 'ein-langes-passwort' }),
      );
      const foreign = sessionCookie(res);
      expect((await call('POST', '/household/new', { name: 'Kochfremd' }, foreign)).ok).toBe(true);
      const [recipe] = await get<{ id: string; imageId: string | null }[]>('/recipes');
      const [entry] = await plan();
      expect(await get('/recipes', foreign)).toEqual([]);
      expect(await plan(foreign)).toEqual([]);
      const status = async (method: string, path: string, body?: unknown) =>
        (await call(method, path, body, foreign)).status;
      expect(
        (await fetch(`${BASE}/recipes/${recipe!.id}`, { headers: { cookie: foreign } })).status,
      ).toBe(404);
      expect(await status('DELETE', `/recipes/${recipe!.id}`)).toBe(404);
      expect(await status('PUT', `/recipes/${recipe!.id}/rating`, { stars: 1 })).toBe(404);
      expect(await status('POST', `/meal-plans/entries/${entry!.id}/recipe`)).toBe(404);
      // Fremde Gerichte lassen sich weder entfernen noch übernehmen
      await status('POST', '/meal-plans/adopt', {
        draftId: crypto.randomUUID(),
        shoppingListId: null,
        base: [entry!.id],
        days: [],
      });
      expect((await plan()).some((e) => e.id === entry!.id)).toBe(true);
      const withImage = (await get<{ imageId: string | null }[]>('/recipes')).find(
        (r) => r.imageId,
      );
      expect(
        (
          await fetch(`${BASE}/recipe-images/${withImage!.imageId}`, {
            headers: { cookie: foreign },
          })
        ).status,
      ).toBe(404);
      const [ownList] = await get<{ id: string }[]>('/shopping/lists');
      expect(
        await status('POST', '/meal-plans/adopt', {
          draftId: '6a0a2f4e-7a0e-4f0c-9a53-0d6a1f1f0003',
          shoppingListId: ownList!.id,
          days: [{ date: week[0], servings: 2, recipe: content('X', [['Reis', 1, 'g']]) }],
        }),
      ).toBe(404);
      expect(await get('/recipes', foreign)).toEqual([]);
    });

    it('liefert über den Assistenten nur Entwürfe', async () => {
      openAiHandler = (body) => {
        if (body.text) return planner(body);
        return toolOutputs(body).length === 0
          ? [
              fakeCall(
                'suggest_meal',
                { date: week[3], recipe_id: null, wish: 'vegetarisch', servings: null },
                'swap',
              ),
            ]
          : [fakeMessage('Der Vorschlag liegt bereit.')];
      };
      const before = await plan();
      const reply = await send<{ status: string; mealDraft?: { days: DraftDay[] } }>(
        'POST',
        '/ai/chat',
        { message: 'Tausche Donnerstag gegen etwas Vegetarisches' },
      );
      expect(reply.status).toBe('done');
      expect(reply.mealDraft!.days).toHaveLength(1);
      expect(reply.mealDraft!.days[0]).toMatchObject({ date: week[3], servings: 4 });
      expect(await plan()).toEqual(before);
    });
  });

  it('meldet ab und macht die Sitzung ungültig', async () => {
    const res = await fetch(`${BASE}/auth/logout`, json('POST', {}, ownerCookie));
    expect(res.status).toBe(204);
    expect((await fetch(`${BASE}/auth/me`, { headers: { cookie: ownerCookie } })).status).toBe(401);
  });
});
