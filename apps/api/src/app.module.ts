import { Module, type MiddlewareConsumer, type NestModule } from '@nestjs/common';
import { AiModule } from './ai/ai.module';
import { AuthModule } from './auth/auth.module';
import { CalendarModule } from './calendar/calendar.module';
import { JsonOnlyMiddleware } from './common/json-only.middleware';
import { ConfigModule } from './config/config.module';
import { GoogleModule } from './google/google.module';
import { HealthModule } from './health/health.module';
import { HouseholdModule } from './household/household.module';
import { MealsModule } from './meals/meals.module';
import { PrismaModule } from './prisma/prisma.module';
import { ShoppingModule } from './shopping/shopping.module';
import { ProjectsModule } from './projects/projects.module';
import { TodosModule } from './todos/todos.module';
import { RemindersModule } from './reminders/reminders.module';
import { ImportModule } from './import/import.module';

/**
 * Modularer Monolith: Jede Fachfunktion ist ein eigenes Nest-Modul.
 * Neue Module (todos, calendar, recipes, shopping, ai, …) werden hier ergänzt.
 */
@Module({
  imports: [
    ConfigModule,
    PrismaModule,
    AuthModule,
    HealthModule,
    HouseholdModule,
    GoogleModule,
    CalendarModule,
    TodosModule,
    RemindersModule,
    ImportModule,
    ProjectsModule,
    ShoppingModule,
    MealsModule,
    AiModule,
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(JsonOnlyMiddleware).forRoutes('*path');
  }
}
