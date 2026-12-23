import { useRef, useState, type Ref } from 'react';
import {
  BookmarkSimpleIcon,
  CalendarPlusIcon,
  CameraIcon,
  CaretLeftIcon,
  CarrotIcon,
  ChefHatIcon,
  CookingPotIcon,
  ImageIcon,
  SparkleIcon,
  StarIcon,
  TrashIcon,
  UsersIcon,
} from '@phosphor-icons/react';
import {
  averageStars,
  formatMinutes,
  formatStars,
  ingredientQuantity,
  MAX_SERVINGS,
  portionFactor,
  recipeDiets,
  recipeMinutes,
  segmentText,
  type RecipeContent,
  type RecipeDto,
} from '@gepurzel/shared';
import { useMe } from '../auth';
import { FormError } from '../components/FormError';
import { FormRow, ListGroup, ListRow } from '../components/List';
import { Menu } from '../components/Menu';
import { Notice } from '../components/Notice';
import { StarRating } from '../components/StarRating';
import { Stepper } from '../components/Stepper';
import { useRateRecipe, useRecipe, useRecipeImage, useSaveMealRecipe } from '../data/hooks';
import { photoToBase64 } from '../lib/imageUpload';
import { MealFacts } from './MealRow';
import { PlanRecipeSheet } from './PlanRecipeSheet';
import { recipeImageUrl } from './RecipeThumb';

/**
 * Die eine Rezeptansicht: Bibliothek, Wochenplan, Entwurf und Startseite zeigen dasselbe.
 * Gespeicherte Rezepte (`recipeId`) haben dazu Bildauswahl, „Einplanen“ und Sterne; nur geplante
 * Gerichte lassen sich hier als Rezept speichern.
 * Die Portionen hier gelten nur fürs Ansehen; Rezept, Plan und Einkaufsliste bleiben unberührt.
 * Mit neuem `key` beginnt sie wieder bei `servings`.
 */
export function RecipeView({
  recipe,
  recipeId = null,
  entryId = null,
  imageId,
  servings: initial = recipe.servings,
  back,
}: {
  recipe: RecipeContent;
  recipeId?: string | null;
  /** Gericht im übernommenen Wochenplan; ohne `recipeId` lässt es sich als Rezept speichern */
  entryId?: string | null;
  imageId: string | null;
  /** Anfangs gezeigte Portionen, z. B. die geplanten */
  servings?: number;
  /** Weg zurück ganz unten, z. B. zum Wochenplan */
  back?: { label: string; onClick: () => void };
}) {
  const [servings, setServings] = useState(initial);
  const [tab, setTab] = useState<'ingredients' | 'steps'>('ingredients');
  const [planning, setPlanning] = useState(false);
  const saved = useRecipe(recipeId ?? undefined).data;
  const save = useSaveMealRecipe();
  const shownImage = saved ? saved.imageId : imageId;
  const factor = portionFactor(servings, recipe.servings);
  const byId = new Map(recipe.ingredients.map((i) => [i.id, i]));
  const more = [
    recipe.diet && recipeDiets[recipe.diet],
    recipe.prepMinutes && `Vorbereitung ${formatMinutes(recipe.prepMinutes)}`,
    recipe.cookMinutes && `Garzeit ${formatMinutes(recipe.cookMinutes)}`,
  ].filter(Boolean);

  return (
    <article className="recipe">
      {(shownImage || recipeId) && (
        <div className="recipe-media">
          {shownImage ? (
            <img src={recipeImageUrl(shownImage)} alt={recipe.title} />
          ) : (
            <span className="recipe-media-empty">
              <CookingPotIcon className="icon-lg" weight="light" aria-hidden />
            </span>
          )}
          {recipeId && (
            <RecipePhotoMenu
              recipeId={recipeId}
              hasImage={shownImage !== null}
              pending={saved?.imageJob?.status === 'pending'}
              failed={saved?.imageJob?.status === 'error' ? saved.imageJob.message : null}
            />
          )}
        </div>
      )}

      <header className="recipe-head">
        <div className="recipe-heading">
          <h3>{recipe.title}</h3>
          <MealFacts minutes={recipeMinutes(recipe)} kcal={recipe.kcalPerServing} />
        </div>
        {recipeId && (
          <button
            type="button"
            className="icon-button primary"
            aria-label="Auf den Wochenplan"
            onClick={() => setPlanning(true)}
          >
            <CalendarPlusIcon className="icon-md" aria-hidden />
          </button>
        )}
        {recipe.description && <p>{recipe.description}</p>}
        {more.length > 0 && <small>{more.join(' · ')}</small>}
      </header>

      <ListGroup>
        <FormRow icon={UsersIcon} label="Portionen">
          <Stepper label="Portionen" value={servings} max={MAX_SERVINGS} onChange={setServings} />
        </FormRow>
        {saved && <RatingRow recipe={saved} />}
        {!recipeId && entryId && (
          <ListRow
            icon={BookmarkSimpleIcon}
            label="Als Rezept speichern"
            detail="Steht bisher nur im Wochenplan"
            chevron={false}
            disabled={save.isPending}
            onClick={() => save.mutate(entryId)}
          />
        )}
      </ListGroup>
      <FormError error={save.error} />

      <div className="segmented wide" role="group" aria-label="Ansicht">
        <button
          type="button"
          aria-pressed={tab === 'ingredients'}
          onClick={() => setTab('ingredients')}
        >
          <CarrotIcon className="icon-sm" aria-hidden /> Zutaten
        </button>
        <button type="button" aria-pressed={tab === 'steps'} onClick={() => setTab('steps')}>
          <ChefHatIcon className="icon-sm" aria-hidden /> Zubereitung
        </button>
      </div>

      {tab === 'ingredients' ? (
        <ListGroup as="ul">
          {recipe.ingredients.map((i) => (
            <li key={i.id}>
              <ListRow label={i.name} detail={i.note} value={ingredientQuantity(i, factor)} />
            </li>
          ))}
          {recipe.ingredients.length === 0 && (
            <li>
              <ListRow className="quiet" label="Noch keine Zutaten" />
            </li>
          )}
        </ListGroup>
      ) : (
        <ListGroup as="ol">
          {recipe.steps.map((step, index) => (
            <li key={step.id}>
              <ListRow
                className="step-row"
                leading={
                  <span className="step-number" aria-hidden>
                    {index + 1}
                  </span>
                }
                leadingSize="badge"
                label={
                  <>
                    {step.title && <strong className="step-title">{step.title}</strong>}
                    {step.content.map((segment, i) => {
                      if (segment.type === 'text') return segment.value;
                      const ingredient = byId.get(segment.ingredientId);
                      return (
                        ingredient && (
                          <span key={i} className="ingredient-ref">
                            {segmentText(segment, ingredient, factor)}
                          </span>
                        )
                      );
                    })}
                  </>
                }
              />
            </li>
          ))}
          {recipe.steps.length === 0 && (
            <li>
              <ListRow className="quiet" label="Noch keine Zubereitung" />
            </li>
          )}
        </ListGroup>
      )}

      {back && (
        <div className="plan-actions">
          <button type="button" className="text-button" onClick={back.onClick}>
            <CaretLeftIcon className="icon-xs" weight="bold" aria-hidden /> {back.label}
          </button>
        </div>
      )}
      {recipeId && (
        <PlanRecipeSheet
          open={planning}
          recipe={{ id: recipeId, title: recipe.title, servings: recipe.servings }}
          onClose={() => setPlanning(false)}
        />
      )}
    </article>
  );
}

/** Eigene Sterne; haben mehrere bewertet, steht der Durchschnitt darunter */
function RatingRow({ recipe }: { recipe: RecipeDto }) {
  const me = useMe().data?.user.id ?? '';
  const rate = useRateRecipe(me);
  const average = averageStars(recipe.ratings);
  return (
    <>
      <FormRow
        icon={StarIcon}
        label={
          <>
            Bewertung
            {recipe.ratings.length > 1 && average !== null && (
              <small className="list-row-detail">Zusammen {formatStars(average)}</small>
            )}
          </>
        }
      >
        <StarRating
          value={recipe.ratings.find((r) => r.userId === me)?.stars ?? null}
          onChange={(stars) => rate.mutate({ id: recipe.id, stars })}
        />
      </FormRow>
      <FormError error={rate.error} />
    </>
  );
}

/** Kameraknopf auf dem Bild: Foto auswählen, aufnehmen, erzeugen oder entfernen */
function RecipePhotoMenu({
  recipeId,
  hasImage,
  pending,
  failed,
}: {
  recipeId: string;
  hasImage: boolean;
  /** Ein Bild entsteht gerade */
  pending: boolean;
  /** Letzter Versuch der KI ist gescheitert */
  failed: string | null;
}) {
  const image = useRecipeImage();
  const gallery = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);

  function upload(files: FileList | null) {
    const file = files?.[0];
    if (file) image.mutate({ id: recipeId, action: 'upload', file: () => photoToBase64(file) });
  }

  return (
    <>
      <div className="recipe-photo-menu">
        <Menu
          label="Bild ändern"
          triggerClassName="icon-button surface"
          trigger={<CameraIcon className="icon-sm" aria-hidden />}
          actions={[
            { label: 'Foto auswählen', icon: ImageIcon, onSelect: () => gallery.current?.click() },
            { label: 'Foto aufnehmen', icon: CameraIcon, onSelect: () => camera.current?.click() },
            {
              label: 'Bild mit Bla erzeugen',
              icon: SparkleIcon,
              disabled: pending || image.isPending,
              onSelect: () => image.mutate({ id: recipeId, action: 'generate' }),
            },
            ...(hasImage
              ? [
                  {
                    label: 'Bild entfernen',
                    icon: TrashIcon,
                    onSelect: () => image.mutate({ id: recipeId, action: 'remove' }),
                  },
                ]
              : []),
          ]}
        />
      </div>
      {pending && <Notice>Das Bild entsteht gerade. Das kann ein bis zwei Minuten dauern.</Notice>}
      {failed && <Notice tone="error">{failed}</Notice>}
      <FormError error={image.error} />
      <PhotoInput ref={gallery} onFiles={upload} />
      <PhotoInput ref={camera} onFiles={upload} camera />
    </>
  );
}

/** Unsichtbare Dateiauswahl; `camera` öffnet auf dem Handy direkt die Kamera */
function PhotoInput({
  ref,
  camera = false,
  onFiles,
}: {
  ref: Ref<HTMLInputElement>;
  camera?: boolean;
  onFiles: (files: FileList | null) => void;
}) {
  return (
    <input
      ref={ref}
      type="file"
      accept="image/*"
      capture={camera ? 'environment' : undefined}
      hidden
      onChange={(e) => {
        onFiles(e.target.files);
        e.target.value = '';
      }}
    />
  );
}
