import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  reminderAcknowledgeSchema,
  reminderCreateSchema,
  reminderUpdateSchema,
  type ReminderCreate,
  type ReminderDto,
  type ReminderUpdate,
} from '@gepurzel/shared';
import { z } from 'zod';
import { CurrentAuth, type AuthContext } from '../auth/auth-context';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { RemindersService } from './reminders.service';

const listQuery = z.object({
  eventId: z.uuid('Ungültiger Termin').optional(),
  todoId: z.uuid('Ungültige Aufgabe').optional(),
});

@Controller('reminders')
export class RemindersController {
  constructor(private readonly reminders: RemindersService) {}

  /** Alle offenen und kommenden; mit ?eventId= oder ?todoId= nur die eines Eintrags */
  @Get()
  list(
    @CurrentAuth() auth: AuthContext,
    @Query(new ZodValidationPipe(listQuery)) query: z.infer<typeof listQuery>,
  ): Promise<ReminderDto[]> {
    return this.reminders.list(auth.household.id, query);
  }

  @Post()
  create(
    @CurrentAuth() auth: AuthContext,
    @Body(new ZodValidationPipe(reminderCreateSchema)) body: ReminderCreate,
  ): Promise<ReminderDto> {
    return this.reminders.create(auth.household.id, auth.user.id, body);
  }

  @Patch(':id')
  update(
    @CurrentAuth() auth: AuthContext,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(reminderUpdateSchema)) body: ReminderUpdate,
  ): Promise<ReminderDto> {
    return this.reminders.update(auth.household.id, id, body);
  }

  /** Zur Kenntnis nehmen: { acknowledged: true } (false nimmt es zurück) */
  @Post(':id/acknowledge')
  acknowledge(
    @CurrentAuth() auth: AuthContext,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(reminderAcknowledgeSchema)) body: { acknowledged: boolean },
  ): Promise<ReminderDto> {
    return this.reminders.acknowledge(auth.household.id, auth.user.id, id, body.acknowledged);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@CurrentAuth() auth: AuthContext, @Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.reminders.remove(auth.household.id, id);
  }
}
