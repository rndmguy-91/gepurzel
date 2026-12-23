import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { z } from 'zod';
import {
  mealPlanAdoptSchema,
  mealPlanGenerateSchema,
  mealReplaceSchema,
  mealSettingsSchema,
  type DraftMeal,
  type MealEntryDto,
  type MealPlanAdoptInput,
  type MealPlanAdoptResult,
  type MealPlanGenerateInput,
  type MealPlanGenerateResult,
  type MealReplaceInput,
  type MealSettings,
  type RecipeDto,
} from '@gepurzel/shared';
import { CurrentAuth, type AuthContext } from '../auth/auth-context';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { MealPlansService } from './meal-plans.service';
import { MealSettingsService } from './meal-settings.service';
import { RecipeAiService } from './recipe-ai.service';

const rangeSchema = z.object({ from: z.iso.date(), to: z.iso.date() });

@Controller('meal-plans')
export class MealPlansController {
  constructor(
    private readonly plans: MealPlansService,
    private readonly settings: MealSettingsService,
    private readonly ai: RecipeAiService,
  ) {}

  @Get()
  list(
    @CurrentAuth() auth: AuthContext,
    @Query(new ZodValidationPipe(rangeSchema)) range: z.infer<typeof rangeSchema>,
  ): Promise<MealEntryDto[]> {
    return this.plans.list(auth.household.id, range.from, range.to);
  }

  @Get('settings')
  getSettings(@CurrentAuth() auth: AuthContext): Promise<MealSettings> {
    return this.settings.get(auth.household.id);
  }

  @Put('settings')
  saveSettings(
    @CurrentAuth() auth: AuthContext,
    @Body(new ZodValidationPipe(mealSettingsSchema)) body: MealSettings,
  ): Promise<MealSettings> {
    return this.settings.save(auth.household.id, body);
  }

  /** Entwurf erzeugen; der Server speichert nichts */
  @Post('generate')
  @HttpCode(200)
  generate(
    @CurrentAuth() auth: AuthContext,
    @Body(new ZodValidationPipe(mealPlanGenerateSchema)) body: MealPlanGenerateInput,
  ): Promise<MealPlanGenerateResult> {
    return this.ai.plan(auth.household.id, auth.user.id, body);
  }

  /** Ein einzelnes Gericht ersetzen oder anpassen; der Server speichert nichts */
  @Post('replace')
  @HttpCode(200)
  replace(
    @CurrentAuth() auth: AuthContext,
    @Body(new ZodValidationPipe(mealReplaceSchema)) body: MealReplaceInput,
  ): Promise<DraftMeal> {
    return this.ai.replace(auth.household.id, auth.user.id, body);
  }

  @Post('adopt')
  @HttpCode(200)
  adopt(
    @CurrentAuth() auth: AuthContext,
    @Body(new ZodValidationPipe(mealPlanAdoptSchema)) body: MealPlanAdoptInput,
  ): Promise<MealPlanAdoptResult> {
    return this.plans.adopt(auth.household.id, auth.user.id, body);
  }

  /** Geplantes Gericht dauerhaft als Rezept speichern */
  @Post('entries/:id/recipe')
  @HttpCode(200)
  saveRecipe(
    @CurrentAuth() auth: AuthContext,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<RecipeDto> {
    return this.plans.saveRecipe(auth.household.id, auth.user.id, id);
  }
}
