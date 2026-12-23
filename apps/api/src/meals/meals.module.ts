import { Module } from '@nestjs/common';
import { OpenAiModule } from '../ai/providers/openai.module';
import { ShoppingModule } from '../shopping/shopping.module';
import { MealPlansController } from './meal-plans.controller';
import { MealPlansService } from './meal-plans.service';
import { MealSettingsService } from './meal-settings.service';
import { RecipeAiService } from './recipe-ai.service';
import { RecipeImagesController } from './recipe-images.controller';
import { RecipeImagesService } from './recipe-images.service';
import { RecipesController } from './recipes.controller';
import { RecipesService } from './recipes.service';

/** Rezepte und Wochenplan. Der KI-Assistent nutzt dieselben Services wie die Oberfläche. */
@Module({
  imports: [ShoppingModule, OpenAiModule],
  controllers: [RecipesController, RecipeImagesController, MealPlansController],
  providers: [
    RecipesService,
    RecipeImagesService,
    RecipeAiService,
    MealPlansService,
    MealSettingsService,
  ],
  exports: [RecipesService, RecipeAiService, MealPlansService, MealSettingsService],
})
export class MealsModule {}
