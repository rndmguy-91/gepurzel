import { useState } from 'react';
import {
  BookOpenIcon,
  CopyIcon,
  DotsThreeIcon,
  PencilSimpleIcon,
  ShoppingCartIcon,
  SparkleIcon,
  TrashIcon,
} from '@phosphor-icons/react';
import { useNavigate, useParams } from 'react-router';
import type { RecipeDto } from '@gepurzel/shared';
import { EmptyState } from '../components/EmptyState';
import { FormError } from '../components/FormError';
import { ActionRow, ListGroup } from '../components/List';
import { Menu, type MenuAction } from '../components/Menu';
import { Sheet } from '../components/Sheet';
import { useRecipe, useRecipeAction, useRecipes } from '../data/hooks';
import { GenerateRecipeSheet } from './GenerateRecipeSheet';
import { ShopRecipeSheet } from './PlanRecipeSheet';
import { RecipeEditorSheet } from './RecipeEditor';
import { RecipeList } from './RecipePicker';
import { RecipeView } from './RecipeView';

/** Rezeptbibliothek. `/haushalt/rezepte/:id` öffnet ein Rezept darüber. */
export function RecipesPage() {
  const { recipeId } = useParams();
  const navigate = useNavigate();
  const recipes = useRecipes();
  const [creating, setCreating] = useState<'manual' | 'ai' | null>(null);
  const open = (r: { id: string }) => void navigate(`/haushalt/rezepte/${r.id}`);

  return (
    <div className="page-content page-list recipe-library">
      {recipes.data?.length === 0 ? (
        <>
          <EmptyState icon={BookOpenIcon} title="Noch keine Rezepte">
            Leg ein eigenes an oder lass dir eins von der KI schreiben.
          </EmptyState>
          <ListGroup>
            <ActionRow icon={PencilSimpleIcon} onClick={() => setCreating('manual')}>
              Rezept anlegen
            </ActionRow>
            <ActionRow icon={SparkleIcon} onClick={() => setCreating('ai')}>
              Rezept mit KI
            </ActionRow>
          </ListGroup>
        </>
      ) : (
        <RecipeList onPick={open} />
      )}
      <FormError error={recipes.error} />
      <RecipeDetail
        id={recipeId}
        onClose={() => void navigate('/haushalt/rezepte')}
        onOpen={open}
      />
      <RecipeEditorSheet
        open={creating === 'manual'}
        onClose={() => setCreating(null)}
        onSaved={open}
      />
      <GenerateRecipeSheet
        open={creating === 'ai'}
        onClose={() => setCreating(null)}
        onSaved={open}
      />
    </div>
  );
}

/** Gespeichertes Rezept mit allem, was man damit tun kann */
function RecipeDetail({
  id,
  onClose,
  onOpen,
}: {
  id: string | undefined;
  onClose: () => void;
  onOpen: (recipe: RecipeDto) => void;
}) {
  const query = useRecipe(id);
  const recipe = query.data;
  const action = useRecipeAction();
  const [panel, setPanel] = useState<'edit' | 'adapt' | 'shop' | null>(null);
  const closePanel = () => setPanel(null);

  const actions: MenuAction[] = recipe
    ? [
        { label: 'Bearbeiten', icon: PencilSimpleIcon, onSelect: () => setPanel('edit') },
        { label: 'Mit Bla anpassen', icon: SparkleIcon, onSelect: () => setPanel('adapt') },
        {
          label: 'Duplizieren',
          icon: CopyIcon,
          onSelect: () =>
            action.mutate(
              { id: recipe.id, action: 'duplicate' },
              { onSuccess: (copy) => copy && onOpen(copy) },
            ),
        },
        {
          label: 'Zutaten einkaufen',
          icon: ShoppingCartIcon,
          onSelect: () => setPanel('shop'),
        },
        {
          label: 'Rezept löschen',
          icon: TrashIcon,
          onSelect: () => {
            if (
              window.confirm(`„${recipe.content.title}“ löschen? Im Wochenplan bleibt es lesbar.`)
            ) {
              action.mutate({ id: recipe.id, action: 'delete' }, { onSuccess: onClose });
            }
          },
        },
      ]
    : [];

  return (
    <>
      <Sheet
        title="Rezept"
        open={id !== undefined}
        onClose={onClose}
        action={
          recipe && (
            <Menu
              label="Rezept bearbeiten"
              triggerClassName="icon-button surface"
              trigger={<DotsThreeIcon className="icon-md" weight="bold" aria-hidden />}
              actions={actions}
            />
          )
        }
      >
        <FormError error={query.error ?? action.error} />
        {recipe && (
          <RecipeView
            key={`${recipe.id}:${recipe.revision}`}
            recipe={recipe.content}
            recipeId={recipe.id}
            imageId={recipe.imageId}
          />
        )}
      </Sheet>
      <RecipeEditorSheet
        open={panel === 'edit'}
        id={recipe?.id}
        recipe={recipe?.content}
        onClose={closePanel}
      />
      <GenerateRecipeSheet
        open={panel === 'adapt'}
        base={recipe?.content}
        onClose={closePanel}
        onSaved={onOpen}
      />
      {recipe && (
        <ShopRecipeSheet
          open={panel === 'shop'}
          recipe={{
            id: recipe.id,
            title: recipe.content.title,
            servings: recipe.content.servings,
          }}
          onClose={closePanel}
        />
      )}
    </>
  );
}
