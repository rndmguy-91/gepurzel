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
  shoppingStoreInputSchema,
  type ShoppingStoreDto,
  type ShoppingStoreInput,
} from '@gepurzel/shared';
import { CurrentAuth, type AuthContext } from '../auth/auth-context';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { StoresService } from './stores.service';

@Controller('shopping/stores')
export class StoresController {
  constructor(private readonly stores: StoresService) {}

  @Get()
  list(@CurrentAuth() auth: AuthContext): Promise<ShoppingStoreDto[]> {
    return this.stores.list(auth.household.id);
  }

  @Post()
  create(
    @CurrentAuth() auth: AuthContext,
    @Body(new ZodValidationPipe(shoppingStoreInputSchema)) body: ShoppingStoreInput,
  ): Promise<ShoppingStoreDto> {
    return this.stores.create(auth.household.id, body);
  }

  @Patch(':id')
  update(
    @CurrentAuth() auth: AuthContext,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(shoppingStoreInputSchema)) body: ShoppingStoreInput,
  ): Promise<ShoppingStoreDto> {
    return this.stores.update(auth.household.id, id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(
    @CurrentAuth() auth: AuthContext,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    await this.stores.remove(auth.household.id, id);
  }
}
