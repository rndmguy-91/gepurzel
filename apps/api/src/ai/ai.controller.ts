import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import {
  aiChatInputSchema,
  aiReferencesSchema,
  type AiChatInput,
  type AiChatReply,
  type AiReferencesInput,
  type AiResolvedReference,
} from '@gepurzel/shared';
import { CurrentAuth, type AuthContext } from '../auth/auth-context';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { AiService } from './ai.service';
import { ReferencesService } from './references.service';

/** KI-Leiste: eine Nachricht (plus kurzer Verlauf) rein, Antwort und ausgeführte Aktionen raus */
@Controller('ai')
export class AiController {
  constructor(
    private readonly ai: AiService,
    private readonly references: ReferencesService,
  ) {}

  @Post('chat')
  @HttpCode(200)
  chat(
    @CurrentAuth() auth: AuthContext,
    @Body(new ZodValidationPipe(aiChatInputSchema)) body: AiChatInput,
  ): Promise<AiChatReply> {
    return this.ai.chat(auth, body);
  }

  /** Aktueller Stand der Objekte, auf die frühere Antworten verweisen */
  @Post('references')
  @HttpCode(200)
  resolve(
    @CurrentAuth() auth: AuthContext,
    @Body(new ZodValidationPipe(aiReferencesSchema)) body: AiReferencesInput,
  ): Promise<AiResolvedReference[]> {
    return this.references.resolve(auth.household.id, body.references);
  }
}
