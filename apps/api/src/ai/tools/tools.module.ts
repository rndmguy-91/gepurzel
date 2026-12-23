import { Module } from '@nestjs/common';
import { CalendarModule } from '../../calendar/calendar.module';
import { MealsModule } from '../../meals/meals.module';
import { RemindersModule } from '../../reminders/reminders.module';
import { ShoppingModule } from '../../shopping/shopping.module';
import { TodosModule } from '../../todos/todos.module';
import { CalendarTools } from './calendar.tools';
import { HouseholdTools } from './household.tools';
import { MealTools } from './meal.tools';
import { ReminderTools } from './reminder.tools';
import { ShoppingTools } from './shopping.tools';
import { TaskTools } from './task.tools';
import { AI_TOOL_SETS, ToolRegistry } from './tool.registry';
import type { ToolSet } from './tool.types';

/** Neue Werkzeug-Gruppen hier eintragen: Provider + Liste unten */
const TOOL_SETS = [
  HouseholdTools,
  TaskTools,
  CalendarTools,
  ShoppingTools,
  ReminderTools,
  MealTools,
];

/**
 * Katalog der KI-Werkzeuge. Eigenes Modul, damit ihn später auch ein MCP-Server nutzen kann.
 */
@Module({
  imports: [TodosModule, CalendarModule, ShoppingModule, RemindersModule, MealsModule],
  providers: [
    ...TOOL_SETS,
    {
      provide: AI_TOOL_SETS,
      useFactory: (...sets: ToolSet[]) => sets,
      inject: TOOL_SETS,
    },
    ToolRegistry,
  ],
  exports: [ToolRegistry],
})
export class ToolsModule {}
