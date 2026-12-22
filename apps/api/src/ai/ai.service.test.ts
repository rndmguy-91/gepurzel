import { describe, expect, it } from 'vitest';
import type { AuthContext } from '../auth/auth-context';
import { AiService, AI_LIMITS } from './ai.service';
import type { ToolRegistry } from './tools/tool.registry';

const auth = {
  sessionId: 's',
  user: { id: 'u1', email: 'a@example.test', displayName: 'Alex', emoji: null, accentColor: null },
  household: { id: 'h1', name: 'Bärenhöhle', role: 'OWNER' },
  households: [],
} as AuthContext;

const message = (text: string) => ({
  type: 'message',
  role: 'assistant',
  content: [{ type: 'output_text', text, annotations: [] }],
});
const call = (name: string, args: unknown, id: string) => ({
  type: 'function_call',
  call_id: id,
  name,
  arguments: JSON.stringify(args),
});

/** Nachgebildetes Modell: jede Runde liefert die nächste Ausgabe */
function fakeProvider(rounds: unknown[][], available = true) {
  const requests: { input: unknown[] }[] = [];
  return {
    requests,
    provider: {
      available,
      create: async (params: { input: unknown[] }) => {
        requests.push({ input: [...params.input] });
        const output = rounds.shift() ?? [message('Fertig.')];
        const text = output
          .filter((o) => (o as { type: string }).type === 'message')
          .map((o) => (o as ReturnType<typeof message>).content[0]!.text)
          .join('');
        return { output, output_text: text };
      },
    },
  };
}

function service(rounds: unknown[][], available = true) {
  const executed: string[] = [];
  const registry = {
    definitions: () => [{ name: 'create_task', description: 'Aufgabe', parameters: {} }],
    execute: async (name: string, args: string) => {
      executed.push(`${name}:${args}`);
      return {
        ok: true,
        output: '{"ok":true}',
        tool: name,
        kind: 'write',
        label: 'angelegt',
        affects: ['todos'],
      };
    },
  } as unknown as ToolRegistry;
  const fake = fakeProvider(rounds, available);
  const ai = new AiService(
    fake.provider as never,
    registry,
    { listMembers: async () => [] } as never,
    { APP_TIMEZONE: 'Europe/Berlin' } as never,
  );
  return { ai, executed, requests: fake.requests };
}

describe('AiService', () => {
  it('meldet, wenn keine KI eingerichtet ist', async () => {
    const { ai } = service([], false);
    expect(await ai.chat(auth, { message: 'Hallo' })).toMatchObject({
      available: false,
      status: 'unavailable',
    });
  });

  it('führt Funktionsaufrufe aus, gibt Ergebnisse zurück und meldet die Aktionen', async () => {
    const { ai, executed, requests } = service([
      [call('create_task', { title: 'A' }, 'c1'), call('create_task', { title: 'A' }, 'c2')],
      [message('Ist angelegt.')],
    ]);
    const reply = await ai.chat(auth, { message: 'Leg A an' });
    expect(reply).toMatchObject({ status: 'done', reply: 'Ist angelegt.', invalidate: ['todos'] });
    // Doppelter Aufruf: nur einmal ausgeführt, nur eine Aktion
    expect(executed).toEqual(['create_task:{"title":"A"}']);
    expect(reply.actions).toHaveLength(1);
    // Zweite Runde enthält beide Ergebnisse
    const outputs = (requests[1]!.input as { type?: string }[]).filter(
      (i) => i.type === 'function_call_output',
    );
    expect(outputs).toHaveLength(2);
  });

  it('erkennt Rückfragen und bricht nach der Höchstzahl an Runden ab', async () => {
    const question = service([[message('Für welchen Tag?')]]);
    expect((await question.ai.chat(auth, { message: 'Termin' })).status).toBe('question');

    const endless = Array.from({ length: AI_LIMITS.rounds + 2 }, (_, i) => [
      call('create_task', { title: `T${i}` }, `c${i}`),
    ]);
    const looping = service(endless);
    const reply = await looping.ai.chat(auth, { message: 'Mach viel' });
    expect(reply.status).toBe('error');
    expect(looping.executed).toHaveLength(AI_LIMITS.rounds);
    expect(reply.actions).toHaveLength(AI_LIMITS.rounds);
  });
});
