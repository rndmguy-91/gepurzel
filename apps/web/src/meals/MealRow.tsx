import type { ReactNode } from 'react';
import { ClockIcon, FlameIcon, UsersIcon } from '@phosphor-icons/react';
import { formatMinutes, recipeMinutes, type DraftMeal } from '@gepurzel/shared';
import { ListRow } from '../components/List';
import { StarValue } from '../components/StarRating';
import { RecipeThumb } from './RecipeThumb';
import { dayTitle } from './week';

/** Zeit, Portionen, Kalorien und Sterne mit Symbol: Wochenplan, Startseite, Rezepte */
export function MealFacts({
  minutes,
  servings,
  kcal,
  stars,
}: {
  minutes?: number | null;
  servings?: number;
  kcal?: number | null;
  /** Durchschnitt der Bewertungen */
  stars?: number | null;
}) {
  return (
    <span className="meal-facts">
      {minutes ? (
        <span>
          <ClockIcon className="icon-xs" aria-hidden /> {formatMinutes(minutes)}
        </span>
      ) : null}
      {servings !== undefined && (
        <span>
          <UsersIcon className="icon-xs" aria-hidden /> {servings} Port.
        </span>
      )}
      {kcal ? (
        <span>
          <FlameIcon className="icon-xs" aria-hidden /> ca. {kcal} kcal / Portion
        </span>
      ) : null}
      {stars ? <StarValue stars={stars} /> : null}
    </span>
  );
}

/** Gericht eines Tages in der Wochenliste, im Entwurf wie im übernommenen Plan */
export function MealRow({
  date,
  servings,
  meal,
  onOpen,
  actions,
}: {
  date: string;
  servings: number;
  meal: Pick<DraftMeal, 'recipe' | 'imageId'>;
  onOpen: () => void;
  actions?: ReactNode;
}) {
  return (
    <ListRow
      className="meal-row"
      leading={<RecipeThumb imageId={meal.imageId} large />}
      leadingSize="meal"
      label={
        <>
          <span className="row-time">{dayTitle(date)}</span>
          <span className="meal-title">{meal.recipe.title}</span>
        </>
      }
      detail={<MealFacts minutes={recipeMinutes(meal.recipe)} servings={servings} />}
      onClick={onOpen}
      actions={actions}
    />
  );
}
