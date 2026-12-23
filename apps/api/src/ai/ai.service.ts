import { Injectable, Logger } from '@nestjs/common';
import { APIError, APIConnectionTimeoutError, APIUserAbortError } from 'openai';
import { toResponseInputItems } from 'openai/lib/responses/ResponseInputItems';
import type { ResponseInputItem } from 'openai/resources/responses/responses';
import {
  aiChatInputSchema,
  type AiAction,
  type AiChatInput,
  type AiChatReply,
  type AiDataKey,
  type AiReference,
} from '@gepurzel/shared';
import type { AuthContext } from '../auth/auth-context';
import { InjectConfig } from '../config/config.module';
import type { Env } from '../config/env';
import { HouseholdService } from '../household/household.service';
import { buildInstructions } from './ai.instructions';
import { OpenAiProvider } from './providers/openai.provider';
import { ReferencesService } from './references.service';
import { ToolRegistry, type ToolCallResult } from './tools/tool.registry';
import type { ToolContext } from './tools/tool.types';

/** Grenzen je Anfrage */
export const AI_LIMITS = {
  /** Runden Modell ↔ Werkzeuge */
  rounds: 6,
  /** Werkzeugaufrufe insgesamt */
  toolCalls: 15,
  /** Gesamtdauer */
  totalMs: 60_000,
  /** Länge der Antwort des Modells (Tokens) */
  outputTokens: 1200,
  /** Länge der Antwort an die App (Zeichen) */
  replyChars: 4000,
  /** Anfragen je Person und Zeitfenster */
  requestsPerWindow: 30,
  windowMs: 10 * 60_000,
};

const UNAVAILABLE =
  'Die KI ist noch nicht eingerichtet. Sobald ein OpenAI-Schlüssel hinterlegt ist, kann ich hier Aufgaben, Termine, Einkäufe und Erinnerungen für euch anlegen.';

/**
 * Zentraler Assistent: nimmt eine Anfrage entgegen, gibt dem Modell Anweisungen und die
 * Werkzeuge aus dem Katalog, führt dessen Funktionsaufrufe aus und liefert die Antwort.
 * Kennt keine Fachlogik – die steckt in den Werkzeugen und Fach-Services.
 */
@Injectable()
export class AiService {
  private readonly logger = new Logger('AiService');
  private readonly usage = new Map<string, number[]>();

  constructor(
    private readonly provider: OpenAiProvider,
    private readonly registry: ToolRegistry,
    private readonly household: HouseholdService,
    private readonly references: ReferencesService,
    @InjectConfig() private readonly config: Env,
  ) {}

  /** Einfaches Ratenlimit je Person (im Speicher, eine Instanz) */
  private allow(userId: string, now = Date.now()): boolean {
    const recent = (this.usage.get(userId) ?? []).filter((t) => now - t < AI_LIMITS.windowMs);
    if (recent.length >= AI_LIMITS.requestsPerWindow) {
      this.usage.set(userId, recent);
      return false;
    }
    recent.push(now);
    this.usage.set(userId, recent);
    return true;
  }

  async chat(auth: AuthContext, raw: AiChatInput): Promise<AiChatReply> {
    const input = aiChatInputSchema.parse(raw);
    const base = {
      actions: [] as AiAction[],
      references: [],
      resolved: [],
      invalidate: [] as AiDataKey[],
    };
    if (!this.provider.available) {
      return { ...base, reply: UNAVAILABLE, available: false, status: 'unavailable' };
    }
    if (!this.allow(auth.user.id)) {
      return {
        ...base,
        reply: 'Das waren gerade sehr viele Anfragen. Bitte versuch es in ein paar Minuten wieder.',
        available: true,
        status: 'error',
      };
    }

    const now = new Date();
    const ctx: ToolContext = {
      householdId: auth.household.id,
      userId: auth.user.id,
      role: auth.household.role,
      members: await this.household.listMembers(auth.household.id),
      timeZone: this.config.APP_TIMEZONE,
      now,
    };
    const instructions = buildInstructions({
      now,
      timeZone: ctx.timeZone,
      householdName: auth.household.name,
      userName: auth.user.displayName,
      members: ctx.members,
      userId: ctx.userId,
      area: input.context,
    });
    const tools = this.registry.definitions(ctx).map((t) => ({
      type: 'function' as const,
      name: t.name,
      description: t.description,
      parameters: t.parameters,
      strict: true,
    }));

    const note =
      input.imageCount > 0
        ? `\n\n(Angehängt: ${input.imageCount} Bild(er). Bilder kann der Assistent noch nicht ansehen – sag das kurz.)`
        : '';
    const conversation: ResponseInputItem[] = [
      ...input.history.map((h) => ({ role: h.role, content: h.content })),
      { role: 'user', content: input.message + note },
    ];

    const actions: AiAction[] = [];
    const references: AiReference[] = [];
    const affected = new Set<AiDataKey>();
    // Gleicher Schreibaufruf mit gleichen Parametern nur einmal ausführen
    const writes = new Map<string, ToolCallResult>();
    let calls = 0;
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), AI_LIMITS.totalMs);
    // Verweise auch bei einem Fehler: was bis dahin geändert wurde, ist geändert
    const finish = async (reply: string, status: AiChatReply['status']): Promise<AiChatReply> => ({
      ...(await this.references.forReply(ctx.householdId, references)),
      reply: reply.trim().slice(0, AI_LIMITS.replyChars),
      available: true,
      status,
      actions,
      invalidate: [...affected],
    });

    try {
      for (let round = 0; round < AI_LIMITS.rounds; round++) {
        const response = await this.provider.create(
          {
            instructions,
            input: conversation,
            tools,
            parallel_tool_calls: true,
            max_output_tokens: AI_LIMITS.outputTokens,
            // Nichts bei OpenAI speichern; Denkschritte verschlüsselt zurückgeben
            store: false,
            include: ['reasoning.encrypted_content'],
          },
          abort.signal,
        );
        const functionCalls = response.output.filter((item) => item.type === 'function_call');
        if (functionCalls.length === 0) {
          const text = response.output_text?.trim();
          if (!text)
            return await finish(
              'Darauf habe ich gerade keine Antwort. Magst du es anders formulieren?',
              'error',
            );
          const status = actions.some((a) => a.ok)
            ? 'done'
            : text.endsWith('?')
              ? 'question'
              : 'answer';
          return await finish(text, status);
        }

        conversation.push(...toResponseInputItems(response.output));
        for (const call of functionCalls) {
          let result: ToolCallResult;
          const key = `${call.name}:${call.arguments}`;
          if (++calls > AI_LIMITS.toolCalls) {
            result = {
              ok: false,
              output: JSON.stringify({ error: 'Zu viele Schritte. Bitte jetzt antworten.' }),
              tool: call.name,
              kind: 'read',
              affects: [],
            };
          } else if (writes.has(key)) {
            result = {
              ...writes.get(key)!,
              output: JSON.stringify({ note: 'Bereits ausgeführt, nicht wiederholen.' }),
            };
          } else {
            result = await this.registry.execute(call.name, call.arguments, ctx);
            if (result.kind === 'write') {
              writes.set(key, result);
              actions.push({
                tool: result.tool,
                label: result.label ?? result.tool,
                ok: result.ok,
              });
              if (result.ok) {
                result.affects.forEach((k) => affected.add(k));
                references.push(...(result.references ?? []));
              }
            }
          }
          conversation.push({
            type: 'function_call_output',
            call_id: call.call_id,
            output: result.output,
          });
        }
      }
      return await finish(
        'Das waren mehr Schritte, als ich auf einmal schaffe. Magst du die Anfrage aufteilen?',
        'error',
      );
    } catch (error) {
      return finish(this.describeError(error), 'error');
    } finally {
      clearTimeout(timer);
    }
  }

  /** Verständlicher Fehlertext; protokolliert wird nur der technische Status */
  private describeError(error: unknown): string {
    if (error instanceof APIUserAbortError || error instanceof APIConnectionTimeoutError) {
      this.logger.warn('OpenAI: Zeitüberschreitung');
      return 'Das hat zu lange gedauert. Bitte versuch es noch einmal.';
    }
    if (error instanceof APIError) {
      this.logger.warn(`OpenAI: Fehler ${error.status ?? 'ohne Status'}`);
      if (error.status === 401)
        return 'Der KI-Schlüssel wird nicht akzeptiert. Bitte in der Konfiguration prüfen.';
      if (error.status === 429)
        return 'Die KI ist gerade ausgelastet oder das Kontingent ist aufgebraucht. Bitte später noch einmal.';
      return 'Die KI ist gerade nicht erreichbar. Bitte später noch einmal.';
    }
    this.logger.error(
      'KI-Anfrage fehlgeschlagen',
      error instanceof Error ? error.stack : undefined,
    );
    return 'Da ist etwas schiefgelaufen. Bitte versuch es noch einmal.';
  }
}
