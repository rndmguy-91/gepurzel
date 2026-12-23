import { useState } from 'react';
import {
  BookOpenIcon,
  GearSixIcon,
  HouseSimpleIcon,
  ListChecksIcon,
  PlusIcon,
  SparkleIcon,
} from '@phosphor-icons/react';
import { Outlet, useLocation, useNavigate } from 'react-router';
import { addButtonClass } from '../components/AddButton';
import type { ChipNode } from '../components/ChipNav';
import { Menu } from '../components/Menu';
import { PageToolbar } from '../components/PageToolbar';
import { useShoppingLists } from '../data/hooks';
import { GenerateRecipeSheet } from '../meals/GenerateRecipeSheet';
import { MealSettingsSheet } from '../meals/MealSettingsSheet';
import { RecipeEditorSheet } from '../meals/RecipeEditor';
import { ShoppingListSheet } from '../shopping/ShoppingListsPage';

const SECTIONS: ChipNode[] = [
  { value: 'wochenplan', label: 'Wochenplan' },
  { value: 'einkauf', label: 'Einkaufen' },
  { value: 'rezepte', label: 'Rezepte' },
];

/**
 * Bereich „Haushalt“: oben die Unterseiten als Chip-Reihe und rechts das Plus, wie Planung.
 * Eine eigene Startseite gibt es nicht, der Tab öffnet immer den Wochenplan (App.tsx).
 */
export function HouseholdPage() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const path = pathname
    .replace(/^\/haushalt\/?/, '')
    .split('/')
    .filter(Boolean);

  const [panel, setPanel] = useState<'list' | 'recipe' | 'ai-recipe' | 'settings' | null>(null);
  const close = () => setPanel(null);
  const openRecipe = (recipe: { id: string }) => void navigate(`/haushalt/rezepte/${recipe.id}`);

  // Einkaufslisten als nächste Ebene: Haushalt › Einkaufen › Wocheneinkauf
  const lists = useShoppingLists().data ?? [];
  const sections = SECTIONS.map((section) =>
    section.value === 'einkauf'
      ? { ...section, children: lists.map((l) => ({ value: l.id, label: l.name })) }
      : section,
  );

  return (
    <main className="page">
      <PageToolbar
        title="Haushalt"
        icon={HouseSimpleIcon}
        items={sections}
        path={path}
        flat
        onNavigate={(next) => void navigate(['/haushalt', ...next].join('/'))}
        action={
          <>
            {path[0] === 'wochenplan' && (
              <button
                type="button"
                className="icon-button compact surface"
                aria-label="Vorgaben für den Wochenplan"
                onClick={() => setPanel('settings')}
              >
                <GearSixIcon className="icon-sm" weight="bold" aria-hidden />
              </button>
            )}
            <Menu
              label="Neu anlegen"
              triggerClassName={addButtonClass}
              trigger={<PlusIcon className="icon-sm" weight="bold" aria-hidden />}
              actions={[
                {
                  label: 'Neue Einkaufsliste',
                  icon: ListChecksIcon,
                  onSelect: () => setPanel('list'),
                },
                {
                  label: 'Neues Rezept',
                  icon: BookOpenIcon,
                  onSelect: () => setPanel('recipe'),
                },
                {
                  label: 'Rezept mit KI',
                  icon: SparkleIcon,
                  onSelect: () => setPanel('ai-recipe'),
                },
              ]}
            />
          </>
        }
      />
      <Outlet />
      <ShoppingListSheet
        open={panel === 'list'}
        list={undefined}
        canDelete={false}
        onClose={close}
        onCreated={(list) => void navigate(`/haushalt/einkauf/${list.id}`)}
      />
      <RecipeEditorSheet open={panel === 'recipe'} onClose={close} onSaved={openRecipe} />
      <GenerateRecipeSheet open={panel === 'ai-recipe'} onClose={close} onSaved={openRecipe} />
      <MealSettingsSheet open={panel === 'settings'} onClose={close} />
    </main>
  );
}
