import { CookingPotIcon } from '@phosphor-icons/react';

export const recipeImageUrl = (id: string, thumb = false) =>
  `/api/recipe-images/${id}${thumb ? '?size=thumb' : ''}`;

/** Kleines Rezeptbild vor einer Zeile; ohne Bild ein ruhiges Symbol in gleicher Größe */
export function RecipeThumb({
  imageId,
  large = false,
}: {
  imageId: string | null;
  /** Größer, im Wochenplan */
  large?: boolean;
}) {
  return (
    <span className={large ? 'recipe-thumb large' : 'recipe-thumb'} aria-hidden>
      {imageId ? (
        <img src={recipeImageUrl(imageId, true)} alt="" loading="lazy" />
      ) : (
        <CookingPotIcon className="icon-md" />
      )}
    </span>
  );
}
