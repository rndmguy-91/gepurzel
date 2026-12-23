import {
  collectNeeds,
  formatNeed,
  needsToBuy,
  type MealDraft,
  type RecipeContent,
  type ShoppingNeed,
} from '@gepurzel/shared';
import { Checkbox } from '../components/Checkbox';
import { FormGroup, ListGroup, ListRow } from '../components/List';
import { Sheet } from '../components/Sheet';
import { useCatalog, useMealSettings } from '../data/hooks';
import { updateDraft } from './draftStore';
import { ListSelect } from './ListSelect';

type Choice = { skipped: readonly string[]; included: readonly string[] };

/** Zusammengefasster Bedarf der Gerichte, gerechnet wie auf dem Server */
export function useNeeds(meals: { servings: number; recipe: RecipeContent }[], choice: Choice) {
  const catalog = useCatalog();
  const pantry = useMealSettings().data?.pantry;
  const needs = collectNeeds(meals, catalog, pantry);
  const buying = new Set(
    needsToBuy(needs, { skipped: [...choice.skipped], included: [...choice.included] }).map(
      (n) => n.key,
    ),
  );
  return { needs, buying };
}

export const ingredientCount = (n: number) => (n === 1 ? '1 Zutat' : `${n} Zutaten`);

/** Wocheneinkauf eines Entwurfs: was mit der Übernahme auf welche Liste kommt */
export function NeedsSheet({
  open,
  draft,
  needs,
  buying,
  onClose,
}: {
  open: boolean;
  draft: MealDraft;
  needs: ShoppingNeed[];
  buying: Set<string>;
  onClose: () => void;
}) {
  function toggle(need: ShoppingNeed, buy: boolean) {
    const field = need.pantry ? 'included' : 'skipped';
    const listed = need.pantry ? buy : !buy;
    updateDraft(draft.id, (d) => ({
      ...d,
      [field]: [...d[field].filter((k) => k !== need.key), ...(listed ? [need.key] : [])],
    }));
  }

  const group = (label: string, list: ShoppingNeed[]) =>
    list.length > 0 && (
      <FormGroup label={label}>
        <ListGroup>
          {list.map((n) => {
            const buy = buying.has(n.key);
            return (
              <ListRow
                key={`${n.key}|${n.unit}`}
                leading={
                  <Checkbox
                    checked={buy}
                    label={`${n.name} einkaufen`}
                    onChange={(on) => toggle(n, on)}
                  />
                }
                leadingSize="check"
                label={n.name}
                value={n.amount !== null && n.unit && formatNeed(n.amount, n.unit)}
                chevron={false}
                onClick={() => toggle(n, !buy)}
              />
            );
          })}
        </ListGroup>
      </FormGroup>
    );

  return (
    <Sheet title="Wocheneinkauf" open={open} onClose={onClose}>
      <ListGroup>
        <ListSelect
          value={draft.shoppingListId}
          onChange={(shoppingListId) =>
            updateDraft(draft.id, (d) => ({ ...d, shoppingListId, moveShopping: true }))
          }
        />
      </ListGroup>
      {draft.shoppingListId ? (
        <>
          {group(
            'Einkaufen',
            needs.filter((n) => !n.pantry),
          )}
          {group(
            'Meist vorrätig',
            needs.filter((n) => n.pantry),
          )}
          <p className="form-hint">
            Kommt mit der Übernahme auf die Liste. Gekauftes und von Hand Geändertes bleibt, wie es
            ist.
          </p>
        </>
      ) : (
        <p className="form-hint">Ohne Liste wird nur der Wochenplan gespeichert.</p>
      )}
    </Sheet>
  );
}
