import { Module } from '@nestjs/common';
import { HouseholdModule } from '../household/household.module';
import { AiController } from './ai.controller';
import { AiService } from './ai.service';
import { OpenAiProvider } from './providers/openai.provider';
import { ToolsModule } from './tools/tools.module';

@Module({
  imports: [ToolsModule, HouseholdModule],
  controllers: [AiController],
  providers: [AiService, OpenAiProvider],
})
export class AiModule {}
