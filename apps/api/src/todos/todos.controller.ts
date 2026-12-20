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

@Controller('todos')
export class TodosController {
  constructor(private readonly todos: TodosService) {}

  @Get()
  list(@CurrentAuth() auth: AuthContext): Promise<TodoDto[]> {
    return this.todos.list(auth.household.id);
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
    return this.todos.update(auth.household.id, id, body);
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
