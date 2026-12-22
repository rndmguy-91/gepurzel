import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import {
  calendarEventInputSchema,
  calendarRangeSchema,
  type CalendarEventDto,
  type CalendarEventInput,
} from '@gepurzel/shared';
import type { z } from 'zod';
import { CurrentAuth, type AuthContext } from '../auth/auth-context';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { EventsService } from './events.service';

@Controller('events')
export class EventsController {
  constructor(private readonly events: EventsService) {}

  @Get()
  list(
    @CurrentAuth() auth: AuthContext,
    @Query(new ZodValidationPipe(calendarRangeSchema)) range: z.infer<typeof calendarRangeSchema>,
  ): Promise<CalendarEventDto[]> {
    return this.events.list(auth.household.id, new Date(range.from), new Date(range.to));
  }

  @Post()
  create(
    @CurrentAuth() auth: AuthContext,
    @Body(new ZodValidationPipe(calendarEventInputSchema)) body: CalendarEventInput,
  ): Promise<CalendarEventDto> {
    return this.events.create(auth.household.id, auth.user.id, body);
  }

  @Put(':id')
  update(
    @CurrentAuth() auth: AuthContext,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(calendarEventInputSchema)) body: CalendarEventInput,
  ): Promise<CalendarEventDto> {
    return this.events.update(auth.household.id, auth.user.id, id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(
    @CurrentAuth() auth: AuthContext,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    await this.events.remove(auth.household.id, id);
  }
}
