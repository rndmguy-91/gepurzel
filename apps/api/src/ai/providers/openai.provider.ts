import { Injectable } from '@nestjs/common';
import OpenAI from 'openai';
import type {
  Response,
  ResponseCreateParamsNonStreaming,
} from 'openai/resources/responses/responses';
import { InjectConfig } from '../../config/config.module';
import type { Env } from '../../config/env';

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
  ): Promise<Response> {
    if (!this.client) throw new Error('OpenAI ist nicht eingerichtet');
    const effort = this.config.OPENAI_REASONING_EFFORT;
    return this.client.responses.create(
      {
        ...params,
        model: this.config.OPENAI_MODEL,
        ...(effort ? { reasoning: { effort } } : {}),
      } as ResponseCreateParamsNonStreaming,
      { signal },
    );
  }
}
