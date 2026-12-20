import { Body, Controller, Post } from '@nestjs/common';
import { aiChatInputSchema, type AiChatInput, type AiChatReply } from '@gepurzel/shared';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { InjectConfig } from '../config/config.module';
import type { Env } from '../config/env';

/**
 * Einstiegspunkt der KI-Leiste. Die eigentliche KI (OpenAI mit Function Calling auf
 * To-dos, Termine und Einkaufsliste) folgt in Phase 5, siehe docs/ARCHITEKTUR.md.
 * Bis dahin antwortet der Endpunkt mit einem Hinweis, damit die Oberfläche schon nutzbar ist.
 */
@Controller('ai')
export class AiController {
  constructor(@InjectConfig() private readonly config: Env) {}

  @Post('chat')
  chat(@Body(new ZodValidationPipe(aiChatInputSchema)) _body: AiChatInput): AiChatReply {
    if (!this.config.OPENAI_API_KEY) {
      return {
        available: false,
        reply:
          'Die KI ist noch nicht eingerichtet. Sobald ein KI-Schlüssel hinterlegt ist, kann ich hier To-dos, Termine und Einkäufe für euch anlegen.',
      };
    }
    return {
      available: false,
      reply:
        'Die KI-Anbindung ist vorbereitet, die Befehle werden im nächsten Schritt freigeschaltet.',
    };
  }
}
