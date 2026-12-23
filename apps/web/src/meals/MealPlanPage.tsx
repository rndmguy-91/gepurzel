import { useEffect, useRef, useState } from 'react';
import {
  ArrowUUpLeftIcon,
  CalendarPlusIcon,
  CaretLeftIcon,
  CaretRightIcon,
  DotsThreeIcon,
  ForkKnifeIcon,
  PencilSimpleIcon,
  PlusIcon,
  ShoppingCartIcon,
} from '@phosphor-icons/react';
import { useLocation, useNavigate, useSearchParams } from 'react-router';
import {
  isoWeekday,
  localIsoDate,
  moveDraftMeal,
  shiftDay,
  weekdayName,
  weekStart,
  type DraftDay,
  type MealDraft,
  type MealEntryDto,
  type MealPlanAdoptInput,
} from '@gepurzel/shared';
import { ApiError } from '../api';
import { EmptyState } from '../components/EmptyState';
import { FormError } from '../components/FormError';
import { ListGroup, ListRow } from '../components/List';
import { Notice } from '../components/Notice';
import { EntryHeader, Sheet } from '../components/Sheet';
import {
  useAdoptPlan,
  useMeals,
  useMealSettings,
  useRecipes,
  useShoppingLists,
} from '../data/hooks';
import { useSwipe } from '../lib/gestures';
import { useNow } from '../lib/useNow';
import { withTransition } from '../lib/viewTransition';
import {
  inWeek,
  isChanged,
  mayReplaceDraft,
  putDay,
  setDraft,
  updateDraft,
  useDraft,
  withSaved,
} from './draftStore';
import { defaultList } from './ListSelect';
import { MealPanel } from './MealSheet';
import { MealRow } from './MealRow';
import { ingredientCount, NeedsSheet, useNeeds } from './NeedsSheet';
import { PlanCreateSheet } from './PlanCreateSheet';
import { AddRecipeSheet } from './PlanRecipeSheet';
import { RecipeView } from './RecipeView';
import { dayList, daysBetween, rangeTitle } from './week';
import { uuid } from '../lib/uuid';

/** Rückmeldung nach dem Übernehmen (Anzahl Zutaten) bzw. Erzeugen (Tage ohne Gericht) */
type PageState = { adopted?: number | null; failed?: string[] } | null;

/**
 * Wochenplan, Woche für Woche (`?woche=` Montag); Wischen oder die Pfeile wechseln sie. Die Seite
 * zeigt nur, was übernommen ist. Neu erstellt und bearbeitet wird in einem Sheet: ein Entwurf,
 * den ✕ verwirft und erst der Haken speichert. Mit Gerichten in `base` ändert er einen Plan.
 */
export function MealPlanPage() {
  const today = localIsoDate(useNow());
  const navigate = useNavigate();
  const state = useLocation().state as PageState;
  const [params, setParams] = useSearchParams();
  const current = weekStart(today);
  const wanted = params.get('woche') ?? '';
  const monday = /^\d{4}-\d\d-\d\d$/.test(wanted) ? weekStart(wanted) : current;
  const sunday = shiftDay(monday, 6);

  const anyDraft = useDraft();
  const draft = inWeek(anyDraft, monday) ? anyDraft : null;
  const from = monday;
  const to = draft && draft.to > sunday ? draft.to : sunday;
  const meals = useMeals(from, to);
  // Beim Blättern stehen noch die Gerichte der vorigen Woche da
  const saved = meals.isPlaceholderData ? undefined : meals.data;
  const settings = useMealSettings().data;
  const lists = useShoppingLists().data;

  const [viewing, setViewing] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [panel, setPanel] = useState<'add' | 'create' | 'needs' | null>(null);
  const adopt = useAdoptPlan();

  // Neuer Entwurf: die schon übernommenen Gerichte der Woche dazunehmen
  useEffect(() => {
    if (draft && !draft.base && saved) {
      setDraft(withSaved({ ...draft, from, to }, saved));
    }
  }, [draft, saved, from, to]);

  const recipes = useRecipes().data;
  /** Bild auch dann aktuell, wenn es nach dem Entwurf entstanden ist */
  const withImage = (d: DraftDay): DraftDay => {
    const recipe = d.meal?.recipeId && recipes?.find((r) => r.id === d.meal?.recipeId);
    return recipe && d.meal ? { ...d, meal: { ...d.meal, imageId: recipe.imageId } } : d;
  };
  const savedDays = (saved ?? []).map(toDay);
  /** Der Entwurf ändert einen übernommenen Plan; sonst ist er ein neuer */
  const changesPlan = Boolean(draft?.base?.length);
  const days: DraftDay[] = draft ? draft.days.filter((d) => d.meal).map(withImage) : savedDays;
  const viewed = days.find((d) => d.date === viewing);
  const edited = draft ? days.find((d) => d.date === editing) : undefined;

  const savedList = (saved ?? []).find((e) => e.shoppingListId)?.shoppingListId;
  const savedNeeds = useNeeds(
    (saved ?? []).filter((e) => e.shoppingListId),
    {
      skipped: (saved ?? []).flatMap((e) => e.skipped),
      included: (saved ?? []).flatMap((e) => e.included),
    },
  );
  const { needs, buying } = useNeeds(
    draft ? days.map((d) => ({ servings: d.servings, recipe: d.meal!.recipe })) : [],
    draft ?? { skipped: [], included: [] },
  );

  /** Kochtage laut Vorgaben, für die noch nichts geplant ist */
  const openDays = daysBetween(from, to).filter(
    (d) =>
      d >= today &&
      settings?.days[isoWeekday(d) - 1]?.servings != null &&
      !days.some((x) => x.date === d),
  );
  const past = sunday < today;
  const removed = (draft?.base ?? []).filter((b) => !draft?.days.some((d) => d.entryId === b.id));

  // Nachbarwochen vorab laden, damit beim Wischen gleich die Gerichte da sind
  useMeals(shiftDay(monday, -7), shiftDay(monday, -1));
  useMeals(shiftDay(monday, 7), shiftDay(monday, 13));

  function go(week: string) {
    if (week === monday) return;
    withTransition(week > monday ? 'next' : 'prev', () => {
      adopt.reset();
      setParams(week === current ? {} : { woche: week }, { replace: true, flushSync: true });
    });
  }

  const page = useRef<HTMLDivElement>(null);
  useSwipe(page, {
    onLeft: () => go(shiftDay(monday, 7)),
    onRight: () => go(shiftDay(monday, -7)),
  });

  /** Neuer, leerer Entwurf dieser Woche */
  const emptyDraft = (): MealDraft => ({
    id: uuid(),
    from: monday,
    to: sunday,
    shoppingListId: defaultList(lists ?? [], settings?.shoppingListId),
    wishes: '',
    days: [],
    skipped: [],
    included: [],
  });

  /** Öffnet den Sheet: ein leerer neuer Plan oder der übernommene zum Bearbeiten */
  function edit() {
    if (!saved || !mayReplaceDraft(monday)) return;
    // Hinweise der letzten Übernahme sind damit erledigt
    void navigate({ search: params.toString() }, { replace: true, state: null });
    setDraft(withSaved(emptyDraft(), saved));
  }

  function discard() {
    if (adopt.isPending) return;
    const question = changesPlan
      ? 'Änderungen verwerfen? Der übernommene Wochenplan bleibt, wie er ist.'
      : 'Entwurf verwerfen? Er lässt sich nicht wiederherstellen.';
    const untouched = draft && saved && !isChanged(draft, saved);
    if (!untouched && !window.confirm(question)) return;
    adopt.reset();
    setDraft(null);
  }

  function save(replace: boolean) {
    if (!draft?.base) return;
    if (changesPlan && saved && !isChanged(draft, saved)) {
      setDraft(null);
      return;
    }
    adopt.mutate(
      {
        draftId: draft.id,
        shoppingListId: draft.shoppingListId,
        base: draft.base.map((b) => b.id),
        moveShopping: draft.moveShopping ?? false,
        days: draft.days.flatMap(
          ({ date, servings, meal, entryId }): MealPlanAdoptInput['days'] => {
            if (!meal) return [];
            if (entryId) return [{ date, servings, entryId }];
            return [
              meal.recipeId
                ? { date, servings, recipeId: meal.recipeId }
                : { date, servings, recipe: meal.recipe },
            ];
          },
        ),
        skipped: draft.skipped,
        included: draft.included,
        replace,
      },
      {
        onSuccess: (result) => {
          setDraft(null);
          const adopted = result.shoppingListId ? result.shoppingCount : null;
          void navigate(monday === current ? '.' : `.?woche=${monday}`, {
            replace: true,
            state: { adopted } satisfies PageState,
          });
        },
      },
    );
  }
  const taken = adopt.error instanceof ApiError && adopt.error.code === 'days_taken';

  const addActions = (
    <ListGroup>
      <ListRow icon={PlusIcon} label="Rezept hinzufügen" onClick={() => setPanel('add')} />
      <ListRow
        icon={CalendarPlusIcon}
        label="Mit Bla planen"
        value={openDays.length > 0 && dayList(openDays)}
        onClick={() => setPanel('create')}
      />
    </ListGroup>
  );

  const dishes = (list: DraftDay[], change: boolean) => (
    <ListGroup as="ul">
      {list.map((d) => (
        <li key={d.date}>
          <MealRow
            date={d.date}
            servings={d.servings}
            meal={d.meal!}
            onOpen={() => setViewing(d.date)}
            actions={
              change ? (
                <button
                  type="button"
                  className="icon-button"
                  aria-label={`${weekdayName(d.date)} ändern`}
                  onClick={() => setEditing(d.date)}
                >
                  <DotsThreeIcon className="icon-md" weight="bold" aria-hidden />
                </button>
              ) : undefined
            }
          />
        </li>
      ))}
    </ListGroup>
  );

  const sheetTitle = changesPlan ? 'Wochenplan bearbeiten' : 'Neuer Wochenplan';

  return (
    <div className="page-content meal-plan" ref={page}>
      <div className="week-nav">
        {monday !== current && (
          <button
            type="button"
            className="icon-button compact surface"
            aria-label="Zur aktuellen Woche"
            onClick={() => go(current)}
          >
            <ArrowUUpLeftIcon className="icon-sm" weight="bold" aria-hidden />
          </button>
        )}
        <div className="week-title" aria-live="polite">
          <h2 aria-current={monday === current ? 'date' : undefined}>{rangeTitle(from, to)}</h2>
        </div>
        {savedDays.length > 0 && (
          <button
            type="button"
            className="icon-button compact surface"
            aria-label="Wochenplan bearbeiten"
            onClick={edit}
          >
            <PencilSimpleIcon className="icon-sm" weight="bold" aria-hidden />
          </button>
        )}
        <button
          type="button"
          className="icon-button compact surface"
          aria-label="Vorige Woche"
          onClick={() => go(shiftDay(monday, -7))}
        >
          <CaretLeftIcon className="icon-sm" weight="bold" aria-hidden />
        </button>
        <button
          type="button"
          className="icon-button compact surface"
          aria-label="Nächste Woche"
          onClick={() => go(shiftDay(monday, 7))}
        >
          <CaretRightIcon className="icon-sm" weight="bold" aria-hidden />
        </button>
      </div>

      {state?.adopted !== undefined && (
        <Notice tone="success">
          {state.adopted
            ? `Der Wochenplan ist gespeichert, ${ingredientCount(state.adopted)} auf der Einkaufsliste.`
            : 'Der Wochenplan ist gespeichert.'}
        </Notice>
      )}
      <FormError error={meals.error} />

      {anyDraft && !draft && (
        <ListGroup>
          <ListRow
            icon={PencilSimpleIcon}
            label="Offener Entwurf"
            detail={rangeTitle(anyDraft.from, anyDraft.to)}
            onClick={() => go(weekStart(anyDraft.from))}
          />
        </ListGroup>
      )}

      {savedDays.length > 0
        ? dishes(savedDays, false)
        : saved && (
            <EmptyState
              icon={ForkKnifeIcon}
              title={past ? 'Nichts geplant' : 'Noch nichts geplant'}
              action={
                !past && (
                  <button type="button" className="button" onClick={edit}>
                    Neuen Wochenplan erstellen
                  </button>
                )
              }
            />
          )}

      {savedList && (
        <ListGroup>
          <ListRow
            icon={ShoppingCartIcon}
            label="Wocheneinkauf"
            value={ingredientCount(savedNeeds.buying.size)}
            to={`/haushalt/einkauf/${savedList}`}
          />
        </ListGroup>
      )}

      <Sheet title={sheetTitle} open={draft !== null} onClose={discard} ownHeader>
        <div className="sheet-page">
          <EntryHeader
            title={sheetTitle}
            subtitle={rangeTitle(from, to)}
            saveLabel={changesPlan ? 'Änderungen übernehmen' : 'Wochenplan erstellen'}
            disabled={adopt.isPending || !draft?.base || (days.length === 0 && !changesPlan)}
            onSave={() => save(false)}
            onClose={discard}
          />
          <FormError error={adopt.error} />
          {taken && (
            <button type="button" className="button block" onClick={() => save(true)}>
              Geplante Gerichte ersetzen
            </button>
          )}
          {state?.failed && (
            <Notice>
              Für {dayList(state.failed)} ist noch kein Gericht gelungen. Tippe noch einmal auf „Mit
              Bla planen“.
            </Notice>
          )}
          {days.length > 0 && dishes(days, true)}
          {addActions}
          {days.length > 0 && (
            <ListGroup>
              <ListRow
                icon={ShoppingCartIcon}
                label="Wocheneinkauf"
                value={draft?.shoppingListId ? ingredientCount(buying.size) : 'Keine Liste'}
                onClick={() => setPanel('needs')}
              />
            </ListGroup>
          )}
          {removed.length > 0 && (
            <p className="form-hint">
              Entfällt mit der Übernahme: {removed.map((r) => r.title).join(', ')}
            </p>
          )}
        </div>
      </Sheet>

      <Sheet title="Rezept" open={viewed !== undefined} onClose={() => setViewing(null)}>
        {viewed?.meal && (
          <RecipeView
            key={viewed.date}
            recipe={viewed.meal.recipe}
            recipeId={viewed.meal.recipeId}
            entryId={draft ? null : viewed.entryId}
            imageId={viewed.meal.imageId}
            servings={viewed.servings}
            back={{ label: 'Zurück zu deinem Wochenplan', onClick: () => setViewing(null) }}
          />
        )}
      </Sheet>

      {draft && (
        <>
          <Sheet
            title={edited ? `${weekdayName(edited.date)} ändern` : 'Gericht ändern'}
            open={edited !== undefined}
            onClose={() => setEditing(null)}
            ownHeader
          >
            {edited && (
              <MealPanel
                day={edited}
                week={daysBetween(from, to).map(
                  (date) => days.find((d) => d.date === date) ?? { date, servings: 0, meal: null },
                )}
                wishes={draft.wishes}
                onChange={(day) =>
                  updateDraft(draft.id, (d) => ({ ...d, days: putDay(d.days, day) }))
                }
                onMove={(target) => {
                  updateDraft(draft.id, (d) => ({
                    ...d,
                    days: moveDraftMeal(d.days, edited.date, target),
                  }));
                  setEditing(target);
                }}
                onRemove={() => {
                  updateDraft(draft.id, (d) => ({
                    ...d,
                    days: d.days.filter((x) => x.date !== edited.date),
                  }));
                  setEditing(null);
                }}
                onClose={() => setEditing(null)}
              />
            )}
          </Sheet>
          <NeedsSheet
            open={panel === 'needs'}
            draft={draft}
            needs={needs}
            buying={buying}
            onClose={() => setPanel(null)}
          />
          <AddRecipeSheet
            open={panel === 'add'}
            days={daysBetween(from, to)}
            filled={days}
            suggested={
              openDays[0] ??
              daysBetween(from, to).find((d) => d >= today && !days.some((x) => x.date === d))
            }
            onAdd={(day) => {
              updateDraft(draft.id, (d) => ({ ...d, days: putDay(d.days, day) }));
              setPanel(null);
            }}
            onClose={() => setPanel(null)}
          />
          <PlanCreateSheet open={panel === 'create'} week={monday} onClose={() => setPanel(null)} />
        </>
      )}
    </div>
  );
}

const toDay = (e: MealEntryDto): DraftDay => ({
  entryId: e.id,
  date: e.date,
  servings: e.servings,
  meal: { recipeId: e.recipeId, imageId: e.imageId, recipe: e.recipe },
});
