import { useState } from 'react';
import { useNavigate } from 'react-router';
import {
  isoWeekday,
  localIsoDate,
  MAX_SERVINGS,
  shiftDay,
  weekdayName,
  weekStart,
  type MealSettings,
  type RecipeContent,
  type ShoppingListDto,
} from '@gepurzel/shared';
import { Checkbox } from '../components/Checkbox';
import { FormError } from '../components/FormError';
import { FormGroup, ListGroup, ListRow } from '../components/List';
import { Notice } from '../components/Notice';
import { EntryHeader, Sheet } from '../components/Sheet';
import { Stepper } from '../components/Stepper';
import { NoteInput } from '../components/TitleInput';
import { useGeneratePlan, useMeals, useMealSettings, useShoppingLists } from '../data/hooks';
import { inWeek, mayReplaceDraft, openDraft, useDraft } from './draftStore';
import { defaultList } from './ListSelect';
import { daysBetween, rangeTitle, shortDay } from './week';

/**
 * Bla plant die noch offenen Tage: alles ist vorausgefüllt, „Wochenplan generieren“ reicht. In
 * einer Woche mit Entwurf kommen die Gerichte dazu, alles andere darin bleibt.
 */
export function PlanCreateSheet({
  open,
  week,
  onClose,
}: {
  open: boolean;
  /** Montag der Woche; sie steht fest und erscheint nur als Unterzeile */
  week: string;
  onClose: () => void;
}) {
  const settings = useMealSettings();
  const lists = useShoppingLists().data;
  return (
    <Sheet title="Mit Bla planen" open={open} onClose={onClose} ownHeader>
      {open &&
        (settings.data && lists ? (
          <CreateForm settings={settings.data} lists={lists} week={week} onClose={onClose} />
        ) : (
          <FormError error={settings.error} />
        ))}
    </Sheet>
  );
}

type Choice = Record<string, { on: boolean; servings: number }>;

function CreateForm({
  settings,
  lists,
  week,
  onClose,
}: {
  settings: MealSettings;
  lists: ShoppingListDto[];
  week: string;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const today = localIsoDate(new Date());
  const from = week;
  const to = shiftDay(week, 6);
  const anyDraft = useDraft();
  const draft = inWeek(anyDraft, weekStart(from)) ? anyDraft : null;
  const [wishes, setWishes] = useState(draft?.wishes ?? '');
  /** Von Hand Geändertes; alles andere folgt den Vorgaben */
  const [changed, setChanged] = useState<Choice>({});
  const planned = useMeals(from, to);
  /** Was schon feststeht: der Entwurf dieser Woche, sonst der übernommene Plan */
  const fixed: { date: string; servings: number; recipe: RecipeContent }[] = draft?.base
    ? draft.days.flatMap((d) => (d.meal ? [{ ...d, recipe: d.meal.recipe }] : []))
    : [
        ...(planned.data ?? []).filter((e) => !draft?.days.some((d) => d.date === e.date)),
        ...(draft?.days ?? []).flatMap((d) => (d.meal ? [{ ...d, recipe: d.meal.recipe }] : [])),
      ];
  const plannedBy = new Map(fixed.map((d) => [d.date, d]));

  const days = daysBetween(from, to).map((date) => {
    const usual = settings.days[isoWeekday(date) - 1]?.servings ?? null;
    // Vergangene und schon belegte Tage bleiben von sich aus frei
    const on = usual !== null && date >= today && !plannedBy.has(date);
    return {
      date,
      ...(changed[date] ?? { on, servings: plannedBy.get(date)?.servings ?? usual ?? 2 }),
    };
  });
  const chosen = days.filter((d) => d.on);

  const generate = useGeneratePlan((result, input) => {
    openDraft(
      {
        from: input.from,
        to: input.to,
        shoppingListId: draft?.shoppingListId ?? defaultList(lists, settings.shoppingListId),
        wishes: input.wishes ?? '',
        days: result.days,
        skipped: [],
        included: [],
      },
      true,
    );
  });

  function start() {
    // vorher fragen, nicht erst nach einer Minute Wartezeit
    const monday = weekStart(from);
    if (!mayReplaceDraft(monday)) return;
    generate.mutate(
      {
        from,
        to,
        days: chosen.map(({ date, servings }) => ({ date, servings })),
        wishes,
        others: fixed
          .filter((f) => f.date >= from && f.date <= to && !chosen.some((c) => c.date === f.date))
          .map((f) => ({ title: f.recipe.title, diet: f.recipe.diet })),
      },
      {
        onSuccess: (result) => {
          onClose();
          const failed = result.days.filter((d) => !d.meal).map((d) => d.date);
          void navigate(`/haushalt/wochenplan?woche=${monday}`, {
            state: failed.length > 0 ? { failed } : null,
          });
        },
      },
    );
  }

  return (
    <div className="sheet-page">
      <EntryHeader
        title="Mit Bla planen"
        subtitle={rangeTitle(from, to)}
        saveLabel="Wochenplan generieren"
        disabled={generate.isPending || chosen.length === 0}
        onSave={start}
        onClose={onClose}
      />
      <FormGroup label="Wünsche für diese Woche">
        <ListGroup>
          <NoteInput
            label="Wünsche für diese Woche"
            placeholder="Optional, z. B. komplett vegetarisch, am Freitag Flammkuchen, vier Möhren verbrauchen"
            value={wishes}
            onChange={setWishes}
          />
        </ListGroup>
      </FormGroup>

      <FormGroup label="Kochtage und Portionen">
        <ListGroup>
          {days.map((d) => {
            const set = (change: Partial<Choice[string]>) =>
              setChanged((c) => ({
                ...c,
                [d.date]: { on: d.on, servings: d.servings, ...change },
              }));
            const existing = plannedBy.get(d.date);
            return (
              <ListRow
                key={d.date}
                leading={
                  <Checkbox
                    checked={d.on}
                    label={`${weekdayName(d.date)} kochen`}
                    onChange={(on) => set({ on })}
                  />
                }
                leadingSize="check"
                label={weekdayName(d.date)}
                detail={existing ? `Geplant: ${existing.recipe.title}` : shortDay(d.date)}
                chevron={false}
                onClick={() => set({ on: !d.on })}
                actions={
                  d.on && (
                    <Stepper
                      label={`Portionen am ${weekdayName(d.date)}`}
                      value={d.servings}
                      max={MAX_SERVINGS}
                      onChange={(servings) => set({ servings })}
                    />
                  )
                }
              />
            );
          })}
        </ListGroup>
      </FormGroup>

      <FormError error={generate.error} />
      {generate.isPending && (
        <Notice>
          Der Wochenplan entsteht. Das dauert etwa eine Minute, lass die App solange offen.
        </Notice>
      )}
      <button
        type="button"
        className="button block"
        disabled={generate.isPending || chosen.length === 0}
        onClick={start}
      >
        Wochenplan generieren
      </button>
    </div>
  );
}
