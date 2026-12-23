import { recipeMinutes, type MealEntryDto } from '@gepurzel/shared';
import { ListGroup, ListRow } from '../components/List';
import { MealFacts } from './MealRow';
import { recipeImageUrl, RecipeThumb } from './RecipeThumb';

/** Ein geplantes Gericht groß: mit Bild als Karte, ohne Bild als Zeile */
export function MealCard({ entry, onOpen }: { entry: MealEntryDto; onOpen: () => void }) {
  return (
    <ListGroup className="meal-card">
      {entry.imageId && (
        <img className="meal-card-image" src={recipeImageUrl(entry.imageId)} alt="" />
      )}
      <ListRow
        leading={!entry.imageId && <RecipeThumb imageId={null} large />}
        leadingSize="meal"
        label={<strong>{entry.recipe.title}</strong>}
        detail={<MealFacts minutes={recipeMinutes(entry.recipe)} servings={entry.servings} />}
        onClick={onOpen}
      />
    </ListGroup>
  );
}
