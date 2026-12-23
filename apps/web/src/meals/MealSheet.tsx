import { useState } from 'react';
import {
  ArrowsClockwiseIcon,
  ArrowsLeftRightIcon,
  BookOpenIcon,
  PencilSimpleIcon,
  TrashIcon,
  UsersIcon,
} from '@phosphor-icons/react';
import {
  MAX_SERVINGS,
  weekdayName,
  type DraftDay,
  type DraftMeal,
  type RecipeDto,
} from '@gepurzel/shared';
import { useQueryClient } from '@tanstack/react-query';
import { api } from '../api';
import { FormError } from '../components/FormError';
import { FormRow, ListGroup, ListRow, OptionRow } from '../components/List';
import { Notice } from '../components/Notice';
import { PageStack } from '../components/PageStack';
import { SheetHeader } from '../components/Sheet';
import { Stepper } from '../components/Stepper';
import { NoteInput } from '../components/TitleInput';
import { useReplaceMeal } from '../data/hooks';
import { RecipeList } from './RecipePicker';
import { RecipeThumb } from './RecipeThumb';
import { RecipeView } from './RecipeView';
import { dayTitle } from './week';

type Page = 'main' | 'adapt' | 'replace' | 'proposal' | 'pick' | 'move';

const ASK = {
  adapt: {
    title: 'Mit Bla anpassen',
    placeholder: 'Was möchtest du ändern?',
    ideas: ['Vegetarisch', 'Ohne Sahne', 'Mehr Gemüse', 'Mit Kartoffeln', 'Schneller'],
  },
  replace: {
    title: 'Anderes Gericht',
    placeholder: 'Worauf habt ihr Lust? (optional)',
    ideas: ['Vegetarisch', 'Mit Nudeln', 'Mit Kartoffeln', 'Etwas Leichtes', 'Schnell'],
  },
} as const;

/**
 * „… ändern“: ein Gericht des Entwurfs (Inhalt eines Sheets). Jede Änderung gilt sofort und nur
 * für diesen Tag; Vorschläge der KI erst, wenn man sie nach dem Ansehen nimmt.
 */
export function MealPanel({
  day,
  week,
  wishes,
  onChange,
  onMove,
  onRemove,
  onClose,
}: {
  day: DraftDay;
  /** Alle Tage des Entwurfs, auch freie */
  week: DraftDay[];
  wishes: string;
  onChange: (day: DraftDay) => void;
  onMove: (date: string) => void;
  onRemove: () => void;
  onClose: () => void;
}) {
  const [page, setPage] = useState<Page>('main');
  const [mode, setMode] = useState<'adapt' | 'replace'>('adapt');
  const [text, setText] = useState('');
  const [ideas, setIdeas] = useState<string[]>([]);
  const [pickError, setPickError] = useState<Error | null>(null);
  const suggest = useReplaceMeal();
  const queryClient = useQueryClient();
  const { meal } = day;
  const back = () => setPage(page === 'proposal' ? mode : 'main');
  if (!meal) return null;

  const instruction = [...ideas, text.trim()].filter(Boolean).join(', ');
  /** Anderes Gericht: der Bezug zum übernommenen Eintrag fällt weg */
  const setMeal = (next: DraftMeal) => {
    onChange({ date: day.date, servings: day.servings, meal: next });
    setPage('main');
  };

  function ask(next: 'adapt' | 'replace') {
    setMode(next);
    setText('');
    setIdeas([]);
    suggest.reset();
    setPage(next);
  }

  async function pick(id: string) {
    setPickError(null);
    try {
      const recipe = await queryClient.fetchQuery({
        queryKey: ['recipes', 'detail', id],
        queryFn: () => api<RecipeDto>(`/recipes/${id}`),
      });
      setMeal({ recipeId: recipe.id, imageId: recipe.imageId, recipe: recipe.content });
    } catch (e) {
      setPickError(e as Error);
    }
  }

  const askPage = (
    <>
      <SheetHeader title={ASK[mode].title} onBack={back} onClose={onClose} />
      <p className="muted">{meal.recipe.title}</p>
      <ListGroup className="wish">
        <NoteInput
          label="Wunsch"
          placeholder={ASK[mode].placeholder}
          value={text}
          onChange={setText}
        />
      </ListGroup>
      <div className="chips">
        {ASK[mode].ideas.map((idea) => {
          const on = ideas.includes(idea);
          return (
            <button
              key={idea}
              type="button"
              className={on ? 'chip selected' : 'chip'}
              aria-pressed={on}
              onClick={() => setIdeas(on ? ideas.filter((i) => i !== idea) : [...ideas, idea])}
            >
              {idea}
            </button>
          );
        })}
      </div>
      <FormError error={suggest.error} />
      {suggest.isPending && <Notice>Einen Moment, das dauert etwa eine halbe Minute.</Notice>}
      <button
        type="button"
        className="button block"
        disabled={suggest.isPending || (mode === 'adapt' && !instruction)}
        onClick={() =>
          suggest.mutate(
            {
              date: day.date,
              servings: day.servings,
              mode,
              instruction,
              current: meal.recipe,
              others: week.flatMap((d) =>
                d.meal && d.date !== day.date ? [d.meal.recipe.title] : [],
              ),
              wishes,
            },
            { onSuccess: () => setPage('proposal') },
          )
        }
      >
        <PencilSimpleIcon className="icon-sm" aria-hidden /> Vorschlag anzeigen
      </button>
    </>
  );

  const pages: Record<Page, React.ReactNode> = {
    main: (
      <>
        <SheetHeader title={`${weekdayName(day.date)} ändern`} onClose={onClose} />
        <FormError error={pickError} />
        <ListGroup>
          <ListRow
            leading={<RecipeThumb imageId={meal.imageId} />}
            leadingSize="tile"
            label={<span className="meal-title">{meal.recipe.title}</span>}
          />
          <FormRow icon={UsersIcon} label="Portionen">
            <Stepper
              label="Portionen"
              value={day.servings}
              max={MAX_SERVINGS}
              onChange={(servings) => onChange({ ...day, servings })}
            />
          </FormRow>
        </ListGroup>
        <ListGroup>
          {day.outdated && meal.recipeId && (
            <ListRow
              icon={ArrowsClockwiseIcon}
              label="Neuen Stand des Rezepts nehmen"
              detail="Das Rezept wurde nach dem Planen geändert"
              chevron={false}
              onClick={() => void pick(meal.recipeId!)}
            />
          )}
          <ListRow icon={PencilSimpleIcon} label={ASK.adapt.title} onClick={() => ask('adapt')} />
          <ListRow
            icon={ArrowsClockwiseIcon}
            label="Anderes Gericht vorschlagen"
            onClick={() => ask('replace')}
          />
          <ListRow
            icon={BookOpenIcon}
            label="Aus Rezepten wählen"
            onClick={() => setPage('pick')}
          />
          <ListRow
            icon={ArrowsLeftRightIcon}
            label="Tag tauschen"
            onClick={() => setPage('move')}
          />
        </ListGroup>
        <div className="plan-actions">
          <button type="button" className="text-button danger" onClick={onRemove}>
            <TrashIcon className="icon-sm" aria-hidden /> Gericht entfernen
          </button>
        </div>
      </>
    ),
    adapt: askPage,
    replace: askPage,
    proposal: suggest.data && (
      <>
        <SheetHeader title="Vorschlag" onBack={back} onClose={onClose} />
        <RecipeView recipe={suggest.data.recipe} imageId={null} servings={day.servings} />
        <button type="button" className="button block" onClick={() => setMeal(suggest.data)}>
          Vorschlag nehmen
        </button>
      </>
    ),
    pick: (
      <>
        <SheetHeader title="Aus Rezepten wählen" onBack={back} onClose={onClose} />
        <FormError error={pickError} />
        <RecipeList onPick={(r) => void pick(r.id)} />
      </>
    ),
    move: (
      <>
        <SheetHeader title="Tag tauschen" onBack={back} onClose={onClose} />
        <ListGroup role="radiogroup" aria-label="Tag">
          {week.map((d) => (
            <OptionRow
              key={d.date}
              label={dayTitle(d.date)}
              detail={d.meal?.recipe.title ?? 'Noch frei'}
              selected={d.date === day.date}
              onClick={() => {
                if (d.date !== day.date) onMove(d.date);
                setPage('main');
              }}
            />
          ))}
        </ListGroup>
      </>
    ),
  };

  return (
    <PageStack page={page} depth={page === 'main' ? 0 : page === 'proposal' ? 2 : 1} onBack={back}>
      {pages[page]}
    </PageStack>
  );
}
