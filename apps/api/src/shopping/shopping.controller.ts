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
  shoppingItemInputSchema,
  shoppingItemUpdateSchema,
  type CatalogArticleDto,
  type ShoppingArticleDto,
  type ShoppingItemDto,
  type ShoppingItemInput,
  type ShoppingItemUpdate,
} from '@gepurzel/shared';
import { CurrentAuth, type AuthContext } from '../auth/auth-context';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { CatalogService } from './catalog.service';
import { ShoppingService } from './shopping.service';

@Controller('shopping')
export class ShoppingController {
  constructor(
    private readonly shopping: ShoppingService,
    private readonly catalog: CatalogService,
  ) {}

  /** Artikel einer Liste: GET /shopping?list=<id> */
  @Get()
  list(
    @CurrentAuth() auth: AuthContext,
    @Query('list', ParseUUIDPipe) listId: string,
  ): Promise<ShoppingItemDto[]> {
    return this.shopping.list(auth.household.id, listId);
  }

  /** Vom Haushalt schon genutzte Artikel, auch selbst eingetragene (für Vorschläge) */
  @Get('articles')
  articles(@CurrentAuth() auth: AuthContext): Promise<ShoppingArticleDto[]> {
    return this.shopping.articles(auth.household.id);
  }

  /** Basiskatalog für alle Haushalte: Namen, Synonyme, Icons, Mengenprofile */
  @Get('catalog')
  catalogArticles(): CatalogArticleDto[] {
    return this.catalog.all();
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
