import { HttpException, Inject, Injectable, Logger } from '@nestjs/common';
import { z } from 'zod';
import type { AiDataKey, AiReference } from '@gepurzel/shared';
import { ToolError, type AiTool, type ToolContext, type ToolSet } from './tool.types';

/** Alle Werkzeug-Gruppen; neue Gruppen in tools.module.ts ergänzen */
export const AI_TOOL_SETS = Symbol('AI_TOOL_SETS');

/** Beschreibung eines Werkzeugs für ein Modell (OpenAI, später auch MCP) */
export type ToolDefinition = {
  name: string;
  description: string;
  /** JSON-Schema, kompatibel mit OpenAI „strict“ */
  parameters: Record<string, unknown>;
};

export type ToolCallResult = {
  ok: boolean;
  /** Text für das Modell (JSON) */
  output: string;
  tool: string;
  kind: 'read' | 'write';
  label?: string;
  /** Angelegte und geänderte Objekte (nur nach Erfolg) */
  references?: AiReference[];
  affects: AiDataKey[];
};

/** Schlüsselwörter, die OpenAI im strict-Modus ablehnt; der Server prüft sie trotzdem mit Zod */
const UNSUPPORTED_KEYS = new Set(['$schema', 'minLength', 'maxLength', 'pattern', 'format']);

function strictSchema(node: unknown): unknown {
  if (Array.isArray(node)) return node.map(strictSchema);
  if (!node || typeof node !== 'object') return node;
  return Object.fromEntries(
    Object.entries(node)
      .filter(([key]) => !UNSUPPORTED_KEYS.has(key))
      .map(([key, value]) => [key, strictSchema(value)]),
  );
}

const ROLE_RANK = { MEMBER: 0, OWNER: 1 } as const;

/**
 * Zentraler Katalog der KI-Werkzeuge. Unabhängig vom Anbieter: liefert Beschreibungen und
 * führt Aufrufe aus – geprüft, im Haushalt der Sitzung und protokolliert. Der Assistent
 * (und später ein MCP-Server) nutzt nur diese Klasse.
 */
@Injectable()
export class ToolRegistry {
  private readonly logger = new Logger('AiTools');
  private readonly tools = new Map<string, AiTool>();

  constructor(@Inject(AI_TOOL_SETS) sets: ToolSet[]) {
    for (const tool of sets.flatMap((set) => set.tools())) {
      if (this.tools.has(tool.name)) throw new Error(`KI-Werkzeug doppelt: ${tool.name}`);
      this.tools.set(tool.name, tool);
    }
  }

  /** Werkzeuge, die diese Rolle nutzen darf */
  available(ctx: Pick<ToolContext, 'role'>): AiTool[] {
    return [...this.tools.values()].filter(
      (tool) => ROLE_RANK[ctx.role] >= ROLE_RANK[tool.minRole ?? 'MEMBER'],
    );
  }

  definitions(ctx: Pick<ToolContext, 'role'>): ToolDefinition[] {
    return this.available(ctx).map((tool) => ({
      name: tool.name,
      description: tool.description,
      parameters: strictSchema(z.toJSONSchema(tool.parameters, { target: 'draft-7' })) as Record<
        string,
        unknown
      >,
    }));
  }

  get(name: string): AiTool | undefined {
    return this.tools.get(name);
  }

  /**
   * Einen Aufruf ausführen. `args` kommt vom Modell und gilt als unsicher: JSON und Parameter
   * werden geprüft; Fehler gehen als Text zurück, damit das Modell reagieren kann.
   */
  async execute(name: string, args: string, ctx: ToolContext): Promise<ToolCallResult> {
    const started = Date.now();
    const tool = this.tools.get(name);
    const fail = (message: string, kind: 'read' | 'write' = 'read'): ToolCallResult => {
      this.logger.warn(`${name} abgelehnt (${Date.now() - started} ms)`);
      return {
        ok: false,
        output: JSON.stringify({ error: message }),
        tool: name,
        kind,
        affects: [],
      };
    };
    if (!tool || !this.available(ctx).includes(tool)) {
      return fail(`Unbekanntes Werkzeug: ${name}`);
    }

    let raw: unknown;
    try {
      raw = JSON.parse(args);
    } catch {
      return fail('Die Parameter sind kein gültiges JSON.', tool.kind);
    }
    const parsed = tool.parameters.safeParse(raw);
    if (!parsed.success) {
      const details = parsed.error.issues
        .map((issue) => `${issue.path.join('.') || 'Parameter'}: ${issue.message}`)
        .join('; ');
      return fail(`Ungültige Parameter – ${details}`, tool.kind);
    }

    try {
      const result = await tool.execute(parsed.data, ctx);
      // Protokoll ohne Inhalte: nur Werkzeug, Haushalt und Dauer
      this.logger.log(`${name} ok (${tool.kind}, ${Date.now() - started} ms)`);
      return {
        ok: true,
        output: JSON.stringify(result.data ?? { ok: true }),
        tool: name,
        kind: tool.kind,
        label: result.label,
        references: result.references,
        affects: tool.affects,
      };
    } catch (error) {
      if (error instanceof ToolError) return fail(error.message, tool.kind);
      if (error instanceof z.ZodError) {
        return fail(error.issues.map((i) => i.message).join('; '), tool.kind);
      }
      if (error instanceof HttpException && error.getStatus() < 500) {
        return fail(error.message, tool.kind);
      }
      this.logger.error(`${name} fehlgeschlagen`, error instanceof Error ? error.stack : undefined);
      return fail('Technischer Fehler beim Ausführen. Nicht als erledigt melden.', tool.kind);
    }
  }
}
