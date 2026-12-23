import { useState } from 'react';
import { MagnifyingGlassIcon } from '@phosphor-icons/react';
import type { RecipeSummaryDto } from '@gepurzel/shared';
import { EmptyState } from '../components/EmptyState';
import { Field } from '../components/Field';
import { ListGroup } from '../components/List';
import { useRecipes } from '../data/hooks';
import { filterRecipes } from './format';
import { MealFacts } from './MealRow';
import { RecipeThumb } from './RecipeThumb';

/** Rezepte als Bildkacheln mit Suche: Bibliothek und Auswahl für den Wochenplan */
export function RecipeList({ onPick }: { onPick: (recipe: RecipeSummaryDto) => void }) {
  const recipes = useRecipes();
  const [text, setText] = useState('');
  const found = filterRecipes(recipes.data ?? [], text);
  return (
    <>
      <ListGroup>
        <Field
          label="Suchen"
          placeholder="Gericht oder Zutat"
          value={text}
          onChange={(e) => setText(e.target.value)}
          enterKeyHint="search"
        />
      </ListGroup>
      {found.length > 0 ? (
        <ul className="recipe-grid">
          {found.map((r) => (
            <li key={r.id}>
              <button type="button" className="recipe-tile" onClick={() => onPick(r)}>
                <RecipeThumb imageId={r.imageId} />
                <span className="meal-title">{r.title}</span>
                <MealFacts minutes={r.minutes} stars={r.rating} />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        recipes.isSuccess && (
          <EmptyState icon={MagnifyingGlassIcon} title="Nichts gefunden">
            {recipes.data.length > 0
              ? 'Versuch es mit einem anderen Gericht oder einer Zutat.'
              : 'Es sind noch keine Rezepte gespeichert.'}
          </EmptyState>
        )
      )}
    </>
  );
}
