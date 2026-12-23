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
  eventEntrySchema,
  type CalendarEventDto,
  type CalendarEventInput,
  type EventEntryDto,
  type EventEntryInput,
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

  /** Eintrag mit einem oder mehreren Terminen anlegen bzw. vollständig speichern */
  @Put('entry')
  saveEntry(
    @CurrentAuth() auth: AuthContext,
    @Body(new ZodValidationPipe(eventEntrySchema)) body: EventEntryInput,
  ): Promise<CalendarEventDto[]> {
    return this.events.saveEntry(auth.household.id, auth.user.id, body);
  }

  /** Alle Termine des Eintrags, zu dem dieser Termin gehört, mit Erinnerungen */
  @Get(':id/entry')
  entry(
    @CurrentAuth() auth: AuthContext,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<EventEntryDto> {
    return this.events.entry(auth.household.id, id);
  }

  @Delete(':id/entry')
  @HttpCode(204)
  async removeEntry(
    @CurrentAuth() auth: AuthContext,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    await this.events.removeEntry(auth.household.id, id);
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
