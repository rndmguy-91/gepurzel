import { useState, type FormEvent } from 'react';
import {
  isoWeekday,
  localIsoDate,
  MAX_SERVINGS,
  weekStart,
  type DraftDay,
  type MealSettings,
  type ShoppingListDto,
} from '@gepurzel/shared';
import { ApiError } from '../api';
import { DateInput } from '../components/DateInput';
import { FormError } from '../components/FormError';
import { FormRow, ListGroup, ListRow } from '../components/List';
import { Notice } from '../components/Notice';
import { PageStack } from '../components/PageStack';
import { EntryHeader, Sheet, SheetHeader } from '../components/Sheet';
import { Stepper } from '../components/Stepper';
import {
  useAdoptPlan,
  useMealSettings,
  useRecipe,
  useShoppingLists,
  useShopRecipe,
} from '../data/hooks';
import { inWeek, putDay, updateDraft, useDraft } from './draftStore';
import { recipeFacts } from './format';
import { defaultList, ListSelect } from './ListSelect';
import { RecipeList } from './RecipePicker';
import { RecipeThumb } from './RecipeThumb';
import { dayTitle } from './week';
import { uuid } from '../lib/uuid';

type Recipe = { id: string; title: string; servings: number };
type FormProps = {
  recipe: Recipe;
  settings: MealSettings;
  lists: ShoppingListDto[];
  onClose: () => void;
};

/**
 * Gespeichertes Rezept an einem Tag einplanen. Gibt es für die Woche einen Entwurf, kommt es
 * dort hinein, sonst direkt in den Plan.
 */
export function PlanRecipeSheet({
  open,
  recipe,
  onClose,
}: {
  open: boolean;
  recipe: Recipe;
  onClose: () => void;
}) {
  const settings = useMealSettings().data;
  const lists = useShoppingLists().data;
  return (
    <Sheet title="Einplanen" open={open} onClose={onClose} ownHeader>
      {open && settings && lists && (
        <PlanForm recipe={recipe} settings={settings} lists={lists} onClose={onClose} />
      )}
    </Sheet>
  );
}

function PlanForm({ recipe, settings, lists, onClose }: FormProps) {
  const adopt = useAdoptPlan();
  const anyDraft = useDraft();
  const saved = useRecipe(recipe.id);
  const [draftId] = useState(() => uuid());
  const [date, setDate] = useState(localIsoDate(new Date()));
  const [servings, setServings] = useState(usualServings(settings, date, recipe.servings));
  const [listId, setListId] = useState(defaultList(lists, settings.shoppingListId));
  const taken = adopt.error instanceof ApiError && adopt.error.code === 'days_taken';
  const draft = date && inWeek(anyDraft, weekStart(date)) ? anyDraft : null;

  function save(replace: boolean) {
    if (draft) {
      if (!saved.data) return;
      const { id, imageId, content } = saved.data;
      updateDraft(draft.id, (d) => ({
        ...d,
        days: putDay(d.days, {
          date,
          servings,
          meal: { recipeId: id, imageId, recipe: content },
        }),
      }));
      onClose();
      return;
    }
    adopt.mutate(
      {
        draftId,
        shoppingListId: listId,
        days: [{ date, servings, recipeId: recipe.id }],
        replace,
      },
      { onSuccess: onClose },
    );
  }
  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (date) save(false);
  }

  const replaced = draft?.days.find((d) => d.date === date)?.meal?.recipe.title;
  return (
    <form onSubmit={onSubmit}>
      <EntryHeader
        title="Einplanen"
        subtitle={recipe.title}
        saveLabel="Einplanen"
        disabled={adopt.isPending || !date}
        onClose={onClose}
      />
      <ListGroup>
        <FormRow label="Tag">
          <DateInput
            label="Tag"
            value={date}
            onChange={(day) => {
              setDate(day);
              if (day) setServings(usualServings(settings, day, recipe.servings));
              adopt.reset();
            }}
          />
        </FormRow>
        <FormRow label="Portionen">
          <Stepper label="Portionen" value={servings} max={MAX_SERVINGS} onChange={setServings} />
        </FormRow>
        {!draft && <ListSelect value={listId} onChange={setListId} />}
      </ListGroup>
      {draft && (
        <p className="form-hint">
          Kommt in deinen offenen Entwurf für diese Woche.
          {replaced && ` Ersetzt dort „${replaced}“.`}
        </p>
      )}
      <FormError error={adopt.error} />
      {taken && (
        <button type="button" className="button block" onClick={() => save(true)}>
          Geplantes Gericht ersetzen
        </button>
      )}
    </form>
  );
}

const usualServings = (settings: MealSettings, day: string, fallback: number) =>
  settings.days[isoWeekday(day) - 1]?.servings ?? fallback;

/** „Rezept hinzufügen“ im Wochenplan: erst das Rezept, dann Tag und Portionen */
export function AddRecipeSheet({
  open,
  days,
  filled,
  suggested,
  onAdd,
  onClose,
}: {
  open: boolean;
  /** Wählbare Tage */
  days: string[];
  filled: DraftDay[];
  /** Vorgewählter Tag */
  suggested: string | undefined;
  onAdd: (day: DraftDay) => void;
  onClose: () => void;
}) {
  return (
    <Sheet title="Rezept hinzufügen" open={open} onClose={onClose} ownHeader>
      {open && (
        <AddForm
          days={days}
          filled={filled}
          suggested={suggested ?? days[0]!}
          onAdd={onAdd}
          onClose={onClose}
        />
      )}
    </Sheet>
  );
}

function AddForm({
  days,
  filled,
  suggested,
  onAdd,
  onClose,
}: {
  days: string[];
  filled: DraftDay[];
  suggested: string;
  onAdd: (day: DraftDay) => void;
  onClose: () => void;
}) {
  const settings = useMealSettings().data;
  const [picked, setPicked] = useState<string | null>(null);
  const recipe = useRecipe(picked ?? undefined);
  const [date, setDate] = useState(suggested);
  /** Von Hand geändert; sonst gelten die Vorgaben des Tages */
  const [own, setOwn] = useState<number | null>(null);
  const data = recipe.data;
  const servings =
    own ?? (settings ? usualServings(settings, date, data?.content.servings ?? 2) : 2);
  const back = () => setPicked(null);

  return (
    <PageStack page={picked ? 'day' : 'pick'} depth={picked ? 1 : 0} onBack={back}>
      {picked ? (
        <>
          <SheetHeader title="Rezept hinzufügen" onBack={back} onClose={onClose} />
          <FormError error={recipe.error} />
          {data && (
            <>
              <ListGroup>
                <ListRow
                  leading={<RecipeThumb imageId={data.imageId} />}
                  leadingSize="tile"
                  label={data.content.title}
                  detail={recipeFacts(data.content).join(' · ')}
                />
                <FormRow label="Tag" as="label">
                  <select
                    className="row-select"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                  >
                    {days.map((d) => (
                      <option key={d} value={d}>
                        {dayTitle(d)}
                        {filled.some((x) => x.date === d) ? ' (belegt)' : ''}
                      </option>
                    ))}
                  </select>
                </FormRow>
                <FormRow label="Portionen">
                  <Stepper
                    label="Portionen"
                    value={servings}
                    max={MAX_SERVINGS}
                    onChange={setOwn}
                  />
                </FormRow>
              </ListGroup>
              <button
                type="button"
                className="button block"
                onClick={() =>
                  onAdd({
                    date,
                    servings,
                    meal: { recipeId: data.id, imageId: data.imageId, recipe: data.content },
                  })
                }
              >
                {filled.some((d) => d.date === date) ? 'Gericht ersetzen' : 'Hinzufügen'}
              </button>
            </>
          )}
        </>
      ) : (
        <>
          <SheetHeader title="Rezept hinzufügen" onClose={onClose} />
          <RecipeList onPick={(r) => setPicked(r.id)} />
        </>
      )}
    </PageStack>
  );
}

/** Zutaten ohne Wochenplan auf eine Einkaufsliste setzen */
export function ShopRecipeSheet({
  open,
  recipe,
  onClose,
}: {
  open: boolean;
  recipe: Recipe;
  onClose: () => void;
}) {
  const settings = useMealSettings().data;
  const lists = useShoppingLists().data;
  return (
    <Sheet title="Zutaten einkaufen" open={open} onClose={onClose} ownHeader>
      {open && settings && lists && (
        <ShopForm recipe={recipe} settings={settings} lists={lists} onClose={onClose} />
      )}
    </Sheet>
  );
}

function ShopForm({ recipe, settings, lists, onClose }: FormProps) {
  const shop = useShopRecipe();
  const [servings, setServings] = useState(recipe.servings);
  const [listId, setListId] = useState(defaultList(lists, settings.shoppingListId));

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (shop.isSuccess) onClose();
    else if (listId) shop.mutate({ id: recipe.id, input: { listId, servings } });
  }

  return (
    <form onSubmit={onSubmit}>
      <EntryHeader
        title="Zutaten einkaufen"
        subtitle={recipe.title}
        saveLabel={shop.isSuccess ? 'Fertig' : 'Auf die Liste setzen'}
        disabled={shop.isPending || !listId}
        onClose={onClose}
      />
      {shop.isSuccess ? (
        <Notice tone="success">
          {shop.data.added.length > 0
            ? `Auf der Liste: ${shop.data.added.join(', ')}`
            : 'Alle Zutaten sind üblicherweise vorrätig.'}
        </Notice>
      ) : (
        <ListGroup>
          <FormRow label="Portionen">
            <Stepper label="Portionen" value={servings} max={MAX_SERVINGS} onChange={setServings} />
          </FormRow>
          <ListSelect value={listId} none="Bitte wählen" onChange={setListId} />
        </ListGroup>
      )}
      <FormError error={shop.error} />
    </form>
  );
}
