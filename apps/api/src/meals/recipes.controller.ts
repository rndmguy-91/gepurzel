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
} from '@nestjs/common';
import {
  recipeContentSchema,
  recipeGenerateSchema,
  recipeImageSchema,
  recipeRatingSchema,
  recipeShoppingSchema,
  type RecipeContent,
  type RecipeContentInput,
  type RecipeDto,
  type RecipeGenerateInput,
  type RecipeImageInput,
  type RecipeRatingInput,
  type RecipeShoppingInput,
  type RecipeSummaryDto,
  type ShoppingAddResult,
} from '@gepurzel/shared';
import { CurrentAuth, type AuthContext } from '../auth/auth-context';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { RecipeAiService } from './recipe-ai.service';
import { RecipeImagesService } from './recipe-images.service';
import { RecipesService } from './recipes.service';

@Controller('recipes')
export class RecipesController {
  constructor(
    private readonly recipes: RecipesService,
    private readonly images: RecipeImagesService,
    private readonly ai: RecipeAiService,
  ) {}

  @Get()
  list(@CurrentAuth() auth: AuthContext): Promise<RecipeSummaryDto[]> {
    return this.recipes.list(auth.household.id);
  }

  /** Vorschlag der KI. Gespeichert wird erst, wenn die Person es ausdrücklich möchte. */
  @Post('generate')
  @HttpCode(200)
  generate(
    @CurrentAuth() auth: AuthContext,
    @Body(new ZodValidationPipe(recipeGenerateSchema)) body: RecipeGenerateInput,
  ): Promise<RecipeContent> {
    return this.ai.recipe(auth.household.id, auth.user.id, body);
  }

  @Get(':id')
  get(
    @CurrentAuth() auth: AuthContext,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<RecipeDto> {
    return this.recipes.get(auth.household.id, id);
  }

  @Post()
  create(
    @CurrentAuth() auth: AuthContext,
    @Body(new ZodValidationPipe(recipeContentSchema)) body: RecipeContentInput,
  ): Promise<RecipeDto> {
    return this.recipes.create(auth.household.id, auth.user.id, body);
  }

  @Put(':id')
  update(
    @CurrentAuth() auth: AuthContext,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(recipeContentSchema)) body: RecipeContentInput,
  ): Promise<RecipeDto> {
    return this.recipes.update(auth.household.id, id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(
    @CurrentAuth() auth: AuthContext,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    await this.recipes.remove(auth.household.id, id);
  }

  @Post(':id/duplicate')
  duplicate(
    @CurrentAuth() auth: AuthContext,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<RecipeDto> {
    return this.recipes.duplicate(auth.household.id, auth.user.id, id);
  }

  /** Eigene Bewertung; jede Person hat genau eine */
  @Put(':id/rating')
  rate(
    @CurrentAuth() auth: AuthContext,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(recipeRatingSchema)) body: RecipeRatingInput,
  ): Promise<RecipeDto> {
    return this.recipes.rate(auth.household.id, auth.user.id, id, body.stars);
  }

  @Post(':id/shopping')
  @HttpCode(200)
  shop(
    @CurrentAuth() auth: AuthContext,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(recipeShoppingSchema)) body: RecipeShoppingInput,
  ): Promise<ShoppingAddResult> {
    return this.recipes.shop(auth.household.id, auth.user.id, id, body);
  }

  @Put(':id/image')
  async uploadImage(
    @CurrentAuth() auth: AuthContext,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(recipeImageSchema)) body: RecipeImageInput,
  ): Promise<RecipeDto> {
    await this.images.upload(auth.household.id, id, body.data);
    return this.recipes.get(auth.household.id, id);
  }

  /** Läuft im Hintergrund weiter, auch wenn die App geschlossen wird */
  @Post(':id/image/generate')
  @HttpCode(202)
  async generateImage(
    @CurrentAuth() auth: AuthContext,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<RecipeDto> {
    const { content } = await this.recipes.get(auth.household.id, id);
    await this.images.generate(auth.household.id, auth.user.id, id, content);
    return this.recipes.get(auth.household.id, id);
  }

  @Delete(':id/image')
  @HttpCode(204)
  async removeImage(
    @CurrentAuth() auth: AuthContext,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    await this.images.remove(auth.household.id, id);
  }
}
