import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { aiChatInputSchema, type AiChatInput, type AiChatReply } from '@gepurzel/shared';
import { CurrentAuth, type AuthContext } from '../auth/auth-context';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { AiService } from './ai.service';

/** KI-Leiste: eine Nachricht (plus kurzer Verlauf) rein, Antwort und ausgeführte Aktionen raus */
@Controller('ai')
export class AiController {
  constructor(private readonly ai: AiService) {}

  @Post('chat')
  @HttpCode(200)
  chat(
    @CurrentAuth() auth: AuthContext,
    @Body(new ZodValidationPipe(aiChatInputSchema)) body: AiChatInput,
  ): Promise<AiChatReply> {
    return this.ai.chat(auth, body);
  }
}
