import { Module } from '@nestjs/common';
import { CalendarModule } from '../calendar/calendar.module';
import { HouseholdModule } from '../household/household.module';
import { MealsModule } from '../meals/meals.module';
import { RemindersModule } from '../reminders/reminders.module';
import { ShoppingModule } from '../shopping/shopping.module';
import { TodosModule } from '../todos/todos.module';
import { AiController } from './ai.controller';
import { AiService } from './ai.service';
import { ReferencesService } from './references.service';
import { OpenAiModule } from './providers/openai.module';
import { ToolsModule } from './tools/tools.module';

@Module({
  imports: [
    ToolsModule,
    OpenAiModule,
    MealsModule,
    HouseholdModule,
    TodosModule,
    CalendarModule,
    RemindersModule,
    ShoppingModule,
  ],
  controllers: [AiController],
  providers: [AiService, ReferencesService],
})
export class AiModule {}
