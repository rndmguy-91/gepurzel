import { Injectable } from '@nestjs/common';
import OpenAI from 'openai';
import type {
  Response,
  ResponseCreateParamsNonStreaming,
} from 'openai/resources/responses/responses';
import { InjectConfig } from '../../config/config.module';
import type { z } from 'zod';
import type { Env } from '../../config/env';
import { AiOutputError } from './ai.errors';
import { toStrictSchema } from './strict-schema';

/** Zeitlimit je Anfrage an OpenAI */
const REQUEST_TIMEOUT_MS = 30_000;

/**
 * Dünne Hülle um das offizielle SDK. Der Schlüssel kommt nur zur Laufzeit aus der Umgebung
 * und verlässt das Backend nie. In Tests zeigt OPENAI_BASE_URL auf einen nachgebildeten Dienst.
 */
@Injectable()
export class OpenAiProvider {
  private readonly client: OpenAI | null;

  constructor(@InjectConfig() private readonly config: Env) {
    this.client = config.OPENAI_API_KEY
      ? new OpenAI({
          apiKey: config.OPENAI_API_KEY,
          baseURL: config.OPENAI_BASE_URL,
          timeout: REQUEST_TIMEOUT_MS,
          maxRetries: 1,
        })
      : null;
  }

  get available(): boolean {
    return this.client !== null;
  }

  get model(): string {
    return this.config.OPENAI_MODEL;
  }

  async create(
    params: Omit<ResponseCreateParamsNonStreaming, 'model'>,
    signal?: AbortSignal,
    timeout?: number,
  ): Promise<Response> {
    if (!this.client) throw new Error('OpenAI ist nicht eingerichtet');
    const effort = this.config.OPENAI_REASONING_EFFORT;
    return this.client.responses.create(
      {
        ...params,
        model: this.config.OPENAI_MODEL,
        ...(effort ? { reasoning: { effort } } : {}),
      } as ResponseCreateParamsNonStreaming,
      { signal, ...(timeout ? { timeout } : {}) },
    );
  }

  /**
   * Antwort nach festem Schema (Structured Outputs). Das Schema gilt für das Modell; geprüft
   * wird die Antwort hier trotzdem.
   */
  async createJson<T extends z.ZodObject>(
    request: { name: string; schema: T; instructions: string; input: string; maxTokens: number },
    signal: AbortSignal,
    timeout: number,
  ): Promise<z.output<T>> {
    const response = await this.create(
      {
        instructions: request.instructions,
        input: request.input,
        max_output_tokens: request.maxTokens,
        store: false,
        text: {
          format: {
            type: 'json_schema',
            name: request.name,
            strict: true,
            schema: toStrictSchema(request.schema),
          },
        },
      },
      signal,
      timeout,
    );
    let raw: unknown;
    try {
      raw = JSON.parse(response.output_text);
    } catch {
      throw new AiOutputError('Die Antwort war unvollständig.');
    }
    const parsed = request.schema.safeParse(raw);
    if (!parsed.success) {
      throw new AiOutputError(parsed.error.issues.map((i) => i.message).join('; '));
    }
    return parsed.data;
  }

  /** Erzeugt ein Bild im Querformat und liefert die Bilddatei */
  async createImage(prompt: string, timeout: number): Promise<Buffer> {
    if (!this.client) throw new Error('OpenAI ist nicht eingerichtet');
    const result = await this.client.images.generate(
      {
        model: this.config.OPENAI_IMAGE_MODEL,
        prompt,
        size: '1536x1024',
        quality: this.config.OPENAI_IMAGE_QUALITY,
        output_format: 'jpeg',
      },
      // Nicht wiederholen: jeder Versuch kostet
      { timeout, maxRetries: 0 },
    );
    const data = result.data?.[0]?.b64_json;
    if (!data) throw new AiOutputError('Es kam kein Bild zurück.');
    return Buffer.from(data, 'base64');
  }
}
