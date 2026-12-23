import { Injectable, Logger } from '@nestjs/common';
import { toResponseInputItems } from 'openai/lib/responses/ResponseInputItems';
import type { ResponseInputItem } from 'openai/resources/responses/responses';
import {
  aiChatInputSchema,
  type AiAction,
  type AiChatInput,
  type AiChatReply,
  type AiDataKey,
  type AiReference,
  type MealDraft,
} from '@gepurzel/shared';
import type { AuthContext } from '../auth/auth-context';
import { InjectConfig } from '../config/config.module';
import type { Env } from '../config/env';
import { HouseholdService } from '../household/household.service';
import { buildInstructions } from './ai.instructions';
import { AiUsage } from './providers/ai.usage';
import { AI_TOO_MANY, describeAiError } from './providers/ai.errors';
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
  /** Gesamtdauer; knapp unter dem Zeitlimit von nginx (120 s), ein Wochenplan braucht lange */
  totalMs: 110_000,
  /** Länge der Antwort des Modells (Tokens) */
  outputTokens: 1200,
  /** Länge der Antwort an die App (Zeichen) */
  replyChars: 4000,
};

const UNAVAILABLE =
  'Die KI ist noch nicht eingerichtet. Sobald ein OpenAI-Schlüssel hinterlegt ist, kann ich hier Aufgaben, Termine, Einkäufe, Rezepte und Erinnerungen für euch anlegen.';

/**
 * Zentraler Assistent: nimmt eine Anfrage entgegen, gibt dem Modell Anweisungen und die
 * Werkzeuge aus dem Katalog, führt dessen Funktionsaufrufe aus und liefert die Antwort.
 * Kennt keine Fachlogik – die steckt in den Werkzeugen und Fach-Services.
 */
@Injectable()
export class AiService {
  private readonly logger = new Logger('AiService');

  constructor(
    private readonly provider: OpenAiProvider,
    private readonly registry: ToolRegistry,
    private readonly household: HouseholdService,
    private readonly references: ReferencesService,
    private readonly usage: AiUsage,
    @InjectConfig() private readonly config: Env,
  ) {}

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
    if (!this.usage.allow(auth.user.id)) {
      return {
        ...base,
        reply: AI_TOO_MANY,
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
    let mealDraft: MealDraft | undefined;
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
      ...(mealDraft ? { mealDraft } : {}),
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
                mealDraft = result.mealDraft ?? mealDraft;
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
      return finish(describeAiError(error, this.logger), 'error');
    } finally {
      clearTimeout(timer);
    }
  }
}
