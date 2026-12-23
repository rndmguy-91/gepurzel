import { useState } from 'react';
import { localIsoDate, mealForTonight } from '@gepurzel/shared';
import { Sheet } from '../components/Sheet';
import { Section, SectionAction } from '../components/Section';
import { useMeals } from '../data/hooks';
import { MealCard } from './MealCard';
import { RecipeView } from './RecipeView';

/**
 * „Heute gibt es“: ab 17 Uhr bis Mitternacht das heutige Gericht. Ergibt sich nur aus Plan und
 * Uhrzeit; es entsteht kein Termin, keine Aufgabe und keine Erinnerung.
 */
export function TonightSection({ now }: { now: Date }) {
  const today = localIsoDate(now);
  const meals = useMeals(today, today);
  const [open, setOpen] = useState<string | null>(null);
  const entry = mealForTonight(meals.data ?? [], now);
  const shown = meals.data?.find((e) => e.id === open);
  return (
    <>
      {entry && (
        <Section
          title="Heute gibt es"
          action={<SectionAction to="/haushalt/wochenplan">Wochenplan</SectionAction>}
        >
          <MealCard entry={entry} onOpen={() => setOpen(entry.id)} />
        </Section>
      )}
      <Sheet title="Rezept" open={shown !== undefined} onClose={() => setOpen(null)}>
        {shown && (
          <RecipeView
            recipe={shown.recipe}
            recipeId={shown.recipeId}
            entryId={shown.id}
            imageId={shown.imageId}
            servings={shown.servings}
          />
        )}
      </Sheet>
    </>
  );
}
