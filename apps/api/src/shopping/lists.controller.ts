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
} from '@nestjs/common';
import {
  shoppingListInputSchema,
  type ShoppingListDto,
  type ShoppingListInput,
} from '@gepurzel/shared';
import { CurrentAuth, type AuthContext } from '../auth/auth-context';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { ListsService } from './lists.service';

@Controller('shopping/lists')
export class ListsController {
  constructor(private readonly lists: ListsService) {}

  @Get()
  list(@CurrentAuth() auth: AuthContext): Promise<ShoppingListDto[]> {
    return this.lists.list(auth.household.id);
  }

  @Post()
  create(
    @CurrentAuth() auth: AuthContext,
    @Body(new ZodValidationPipe(shoppingListInputSchema)) body: ShoppingListInput,
  ): Promise<ShoppingListDto> {
    return this.lists.create(auth.household.id, body);
  }

  @Patch(':id')
  update(
    @CurrentAuth() auth: AuthContext,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(shoppingListInputSchema)) body: ShoppingListInput,
  ): Promise<ShoppingListDto> {
    return this.lists.update(auth.household.id, id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(
    @CurrentAuth() auth: AuthContext,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    await this.lists.remove(auth.household.id, id);
  }
}
