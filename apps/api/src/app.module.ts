import { Module, type MiddlewareConsumer, type NestModule } from '@nestjs/common';
import { AuthModule } from './auth/auth.module';
import { JsonOnlyMiddleware } from './common/json-only.middleware';
import { ConfigModule } from './config/config.module';
import { HealthModule } from './health/health.module';
import { HouseholdModule } from './household/household.module';
import { PrismaModule } from './prisma/prisma.module';

/**
 * Modularer Monolith: Jede Fachfunktion ist ein eigenes Nest-Modul.
 * Neue Module (todos, calendar, recipes, shopping, ai, …) werden hier ergänzt.
 */
@Module({
  imports: [ConfigModule, PrismaModule, AuthModule, HealthModule, HouseholdModule],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(JsonOnlyMiddleware).forRoutes('*path');
  }
}
