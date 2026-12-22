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
  todoInputSchema,
  todoRangeSchema,
  todoUpdateSchema,
  type TodoDto,
  type TodoInput,
  type TodoSuggestion,
  type TodoUpdate,
} from '@gepurzel/shared';
import { z } from 'zod';
import { CurrentAuth, type AuthContext } from '../auth/auth-context';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { TodosService } from './todos.service';

const suggestionQuery = z.object({ date: z.iso.date({ message: 'Ungültiges Datum' }) });
const eventQuery = z.object({ eventId: z.uuid('Ungültiger Termin') });
const projectQuery = z.object({ projectId: z.uuid('Ungültiges Projekt') });

@Controller('todos')
export class TodosController {
  constructor(private readonly todos: TodosService) {}

  @Get()
  list(@CurrentAuth() auth: AuthContext): Promise<TodoDto[]> {
    return this.todos.list(auth.household.id);
  }

  /** Eingeplante Aufgaben für den Kalender: ?from=YYYY-MM-DD&to=YYYY-MM-DD */
  @Get('scheduled')
  scheduled(
    @CurrentAuth() auth: AuthContext,
    @Query(new ZodValidationPipe(todoRangeSchema)) query: z.infer<typeof todoRangeSchema>,
  ): Promise<TodoDto[]> {
    return this.todos.scheduled(auth.household.id, query.from, query.to);
  }

  /** Aufgaben eines Termins: ?eventId=… */
  @Get('by-event')
  byEvent(
    @CurrentAuth() auth: AuthContext,
    @Query(new ZodValidationPipe(eventQuery)) query: z.infer<typeof eventQuery>,
  ): Promise<TodoDto[]> {
    return this.todos.forEvent(auth.household.id, query.eventId);
  }

  @Get('by-project')
  byProject(
    @CurrentAuth() auth: AuthContext,
    @Query(new ZodValidationPipe(projectQuery)) query: z.infer<typeof projectQuery>,
  ) {
    return this.todos.forProject(auth.household.id, query.projectId);
  }

  @Get('suggestions')
  suggestions(
    @CurrentAuth() auth: AuthContext,
    @Query(new ZodValidationPipe(suggestionQuery)) query: z.infer<typeof suggestionQuery>,
  ): Promise<TodoSuggestion[]> {
    return this.todos.suggestions(auth.household.id, query.date);
  }

  @Post()
  create(
    @CurrentAuth() auth: AuthContext,
    @Body(new ZodValidationPipe(todoInputSchema)) body: TodoInput,
  ): Promise<TodoDto> {
    return this.todos.create(auth.household.id, auth.user.id, body);
  }

  @Patch(':id')
  update(
    @CurrentAuth() auth: AuthContext,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(todoUpdateSchema)) body: TodoUpdate,
  ): Promise<TodoDto> {
    return this.todos.update(auth.household.id, auth.user.id, id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(
    @CurrentAuth() auth: AuthContext,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    await this.todos.remove(auth.household.id, id);
  }
}
