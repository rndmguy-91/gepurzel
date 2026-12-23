import {
  formatMinutes,
  recipeDiets,
  recipeMinutes,
  type RecipeContent,
  type RecipeSummaryDto,
} from '@gepurzel/shared';

/** „30 Min. · 600 kcal · Vegetarisch“ */
export function recipeFacts(
  recipe: Pick<RecipeContent, 'kcalPerServing' | 'diet'> &
    (
      | Pick<RecipeContent, 'totalMinutes' | 'prepMinutes' | 'cookMinutes'>
      | { minutes: number | null }
    ),
): string[] {
  const minutes = 'minutes' in recipe ? recipe.minutes : recipeMinutes(recipe);
  return [
    minutes && formatMinutes(minutes),
    recipe.kcalPerServing && `${recipe.kcalPerServing} kcal`,
    recipe.diet && recipeDiets[recipe.diet],
  ].filter((x): x is string => Boolean(x));
}

/** Suche in Name, Beschreibung und Zutaten; alle Wörter müssen vorkommen */
export function filterRecipes(recipes: RecipeSummaryDto[], text: string): RecipeSummaryDto[] {
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return recipes;
  return recipes.filter((r) => {
    const all = [
      r.title,
      r.description ?? '',
      r.diet ? recipeDiets[r.diet] : '',
      ...r.ingredientNames,
    ]
      .join(' ')
      .toLowerCase();
    return words.every((w) => all.includes(w));
  });
}
