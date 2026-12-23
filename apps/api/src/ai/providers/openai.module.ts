import { Module } from '@nestjs/common';
import { AiUsage } from './ai.usage';
import { OpenAiProvider } from './openai.provider';

/** Zugang zu OpenAI samt Ratenlimit, gemeinsam für Assistent und Rezepte */
@Module({ providers: [OpenAiProvider, AiUsage], exports: [OpenAiProvider, AiUsage] })
export class OpenAiModule {}
