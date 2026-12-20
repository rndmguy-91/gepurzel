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
  shoppingItemInputSchema,
  shoppingItemUpdateSchema,
  type ShoppingItemDto,
  type ShoppingItemInput,
  type ShoppingItemUpdate,
} from '@gepurzel/shared';
import { CurrentAuth, type AuthContext } from '../auth/auth-context';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { ShoppingService } from './shopping.service';

@Controller('shopping')
export class ShoppingController {
  constructor(private readonly shopping: ShoppingService) {}

  @Get()
  list(@CurrentAuth() auth: AuthContext): Promise<ShoppingItemDto[]> {
    return this.shopping.list(auth.household.id);
  }

  @Post()
  add(
    @CurrentAuth() auth: AuthContext,
    @Body(new ZodValidationPipe(shoppingItemInputSchema)) body: ShoppingItemInput,
  ): Promise<ShoppingItemDto> {
    return this.shopping.add(auth.household.id, auth.user.id, body);
  }

  @Patch(':id')
  update(
    @CurrentAuth() auth: AuthContext,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(shoppingItemUpdateSchema)) body: ShoppingItemUpdate,
  ): Promise<ShoppingItemDto> {
    return this.shopping.update(auth.household.id, id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(
    @CurrentAuth() auth: AuthContext,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    await this.shopping.remove(auth.household.id, id);
  }
}
