import { useRef, useState, type FormEvent } from 'react';
import { ArrowUpIcon, PlusIcon, TrashIcon } from '@phosphor-icons/react';
import {
  formatAmount,
  ingredientQuantity,
  MAX_SERVINGS,
  parseAmount,
  parseQuantity,
  parseShoppingInput,
  quantityUnits,
  recipeContentSchema,
  recipeDietIds,
  recipeDiets,
  unitIds,
  type QuantityUnit,
  type RecipeContent,
  type RecipeDiet,
  type RecipeDto,
  type RecipeIngredient,
  type RecipeStep,
} from '@gepurzel/shared';
import { FormError } from '../components/FormError';
import { ActionRow, FormGroup, FormRow, ListGroup, ListRow, SwitchRow } from '../components/List';
import { EntryHeader, Sheet } from '../components/Sheet';
import { Stepper } from '../components/Stepper';
import { NoteInput, TitleInput } from '../components/TitleInput';
import { useSaveRecipe } from '../data/hooks';
import { StepEditor, type ChipEdit, type StepEditorHandle } from './StepEditor';
import { newReference } from './stepDom';
import { uuid } from '../lib/uuid';

const newId = () => uuid();
const newStep = (): RecipeStep => ({ id: newId(), title: null, content: [] });

/** „500 g Kartoffeln“, „2 EL Senf“, „Salz“ → Zutat */
export function parseIngredient(text: string): RecipeIngredient | null {
  const { name, quantity } = parseShoppingInput(text);
  if (!name) return null;
  const parsed = quantity ? parseQuantity(quantity) : null;
  return {
    id: newId(),
    articleId: null,
    name: quantity && !parsed ? text.trim() : name,
    amount: parsed?.amount ?? null,
    unit: parsed ? (parsed.unit === 'none' ? 'piece' : parsed.unit) : 'none',
    note: null,
    scalable: true,
  };
}

/** Rezept anlegen (`recipe` ohne `id`: Vorlage) oder bearbeiten */
export function RecipeEditorSheet({
  open,
  id,
  recipe,
  onClose,
  onSaved,
}: {
  open: boolean;
  id?: string;
  recipe?: RecipeContent | null;
  onClose: () => void;
  onSaved?: (recipe: RecipeDto) => void;
}) {
  const title = id ? 'Rezept bearbeiten' : 'Neues Rezept';
  return (
    <Sheet title={title} open={open} onClose={onClose} ownHeader>
      {open && (
        <RecipeForm
          title={title}
          id={id}
          recipe={recipe ?? null}
          onDone={onClose}
          onSaved={onSaved}
        />
      )}
    </Sheet>
  );
}

const minutesText = (n: number | null | undefined) => (n ? String(n) : '');
const toNumber = (text: string) => (text ? Number(text) : null);

function NumberRow({
  label,
  unit,
  value,
  onChange,
}: {
  label: string;
  unit: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <FormRow label={label} as="label">
      <input
        className="row-input"
        inputMode="numeric"
        autoComplete="off"
        placeholder="–"
        maxLength={4}
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, ''))}
      />
      <span className="muted">{unit}</span>
    </FormRow>
  );
}

function RecipeForm({
  title: heading,
  id,
  recipe,
  onDone,
  onSaved,
}: {
  title: string;
  id?: string;
  recipe: RecipeContent | null;
  onDone: () => void;
  onSaved?: (recipe: RecipeDto) => void;
}) {
  const save = useSaveRecipe();
  const [title, setTitle] = useState(recipe?.title ?? '');
  const [description, setDescription] = useState(recipe?.description ?? '');
  const [servings, setServings] = useState(recipe?.servings ?? 2);
  const [total, setTotal] = useState(minutesText(recipe?.totalMinutes));
  const [prep, setPrep] = useState(minutesText(recipe?.prepMinutes));
  const [cook, setCook] = useState(minutesText(recipe?.cookMinutes));
  const [kcal, setKcal] = useState(minutesText(recipe?.kcalPerServing));
  const [diet, setDiet] = useState<RecipeDiet | ''>(recipe?.diet ?? '');
  const [ingredients, setIngredients] = useState(recipe?.ingredients ?? []);
  const [steps, setSteps] = useState<RecipeStep[]>(
    recipe?.steps.length ? recipe.steps : [newStep()],
  );
  const [quick, setQuick] = useState('');
  const [invalid, setInvalid] = useState<Error | null>(null);
  const [editing, setEditing] = useState<RecipeIngredient | null>(null);
  /** Schritt, in den eine Zutat eingefügt wird */
  const [picking, setPicking] = useState<string | null>(null);
  const [chip, setChip] = useState<ChipEdit | null>(null);
  const editors = useRef(new Map<string, StepEditorHandle>());

  function addQuick() {
    const ingredient = parseIngredient(quick);
    if (!ingredient) return;
    setIngredients((list) => [...list, ingredient]);
    setQuick('');
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    // Noch nicht bestätigte Zutat im Schnellfeld nicht verlieren
    const pending = parseIngredient(quick);
    const parsed = recipeContentSchema.safeParse({
      title,
      description: description.trim() || null,
      servings,
      totalMinutes: toNumber(total),
      prepMinutes: toNumber(prep),
      cookMinutes: toNumber(cook),
      kcalPerServing: toNumber(kcal),
      diet: diet || null,
      ingredients: pending ? [...ingredients, pending] : ingredients,
      steps: steps.filter((s) =>
        s.content.some((c) => c.type === 'ingredient' || c.value.trim() !== ''),
      ),
    });
    if (!parsed.success) {
      setInvalid(new Error(parsed.error.issues[0]?.message));
      return;
    }
    setInvalid(null);
    save.mutate(
      { id, content: parsed.data },
      {
        onSuccess: (saved) => {
          onDone();
          onSaved?.(saved);
        },
      },
    );
  }

  function addStep(after?: string) {
    const step = newStep();
    setSteps((list) => {
      const index = after ? list.findIndex((s) => s.id === after) + 1 : list.length;
      return [...list.slice(0, index), step, ...list.slice(index)];
    });
    requestAnimationFrame(() => editors.current.get(step.id)?.focus());
  }

  return (
    <>
      <form onSubmit={onSubmit} noValidate autoComplete="off">
        <EntryHeader
          title={heading}
          saveLabel="Speichern"
          disabled={save.isPending}
          onClose={onDone}
        />
        <FormError error={invalid ?? save.error} />
        <ListGroup>
          <TitleInput
            label="Name"
            placeholder="Name des Gerichts"
            value={title}
            onChange={setTitle}
            autoFocus={!recipe}
            maxLength={160}
          />
          <NoteInput
            label="Beschreibung"
            placeholder="Beschreibung hinzufügen"
            value={description}
            onChange={setDescription}
          />
          <FormRow label="Portionen">
            <Stepper label="Portionen" value={servings} max={MAX_SERVINGS} onChange={setServings} />
          </FormRow>
        </ListGroup>

        <FormGroup label="Zutaten">
          <ListGroup even>
            {ingredients.map((i) => (
              <ListRow
                key={i.id}
                label={i.name}
                detail={i.note}
                value={ingredientQuantity(i, 1)}
                onClick={() => setEditing(i)}
              />
            ))}
            <FormRow>
              <input
                className="row-input start"
                placeholder="z. B. 500 g Kartoffeln"
                aria-label="Zutat hinzufügen"
                autoComplete="off"
                enterKeyHint="done"
                value={quick}
                onChange={(e) => setQuick(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key !== 'Enter') return;
                  e.preventDefault();
                  addQuick();
                }}
              />
              <button
                type="button"
                className="icon-button compact subtle"
                aria-label="Zutat hinzufügen"
                disabled={!quick.trim()}
                onPointerDown={(e) => e.preventDefault()}
                onClick={addQuick}
              >
                <PlusIcon className="icon-sm" weight="bold" aria-hidden />
              </button>
            </FormRow>
          </ListGroup>
        </FormGroup>

        <FormGroup label="Zubereitung">
          {steps.map((step, index) => (
            <div key={step.id} className="card step-card">
              <div className="step-card-head">
                <span className="step-number" aria-hidden>
                  {index + 1}
                </span>
                <button
                  type="button"
                  className="text-button"
                  disabled={ingredients.length === 0}
                  // Tastatur und Cursor im Schritt lassen, bis die Auswahl offen ist
                  onPointerDown={(e) => e.preventDefault()}
                  onClick={() => setPicking(step.id)}
                >
                  <PlusIcon className="icon-xs" weight="bold" aria-hidden /> Zutat einfügen
                </button>
                <span className="spacer" />
                {index > 0 && (
                  <button
                    type="button"
                    className="icon-button compact"
                    aria-label={`Schritt ${index + 1} nach oben`}
                    onClick={() =>
                      setSteps((list) => {
                        const next = [...list];
                        [next[index - 1], next[index]] = [next[index]!, next[index - 1]!];
                        return next;
                      })
                    }
                  >
                    <ArrowUpIcon className="icon-sm" aria-hidden />
                  </button>
                )}
                {steps.length > 1 && (
                  <button
                    type="button"
                    className="icon-button compact"
                    aria-label={`Schritt ${index + 1} entfernen`}
                    onClick={() => setSteps((list) => list.filter((s) => s.id !== step.id))}
                  >
                    <TrashIcon className="icon-sm" aria-hidden />
                  </button>
                )}
              </div>
              <input
                className="step-title-input"
                placeholder="Überschrift, z. B. Reis kochen"
                aria-label={`Überschrift von Schritt ${index + 1}`}
                autoComplete="off"
                maxLength={80}
                value={step.title ?? ''}
                onChange={(e) => {
                  const text = e.target.value;
                  setSteps((list) =>
                    list.map((s) => (s.id === step.id ? { ...s, title: text || null } : s)),
                  );
                }}
                onKeyDown={(e) => {
                  if (e.key !== 'Enter') return;
                  e.preventDefault();
                  editors.current.get(step.id)?.focus();
                }}
              />
              <StepEditor
                ref={(handle) => {
                  if (handle) editors.current.set(step.id, handle);
                  else editors.current.delete(step.id);
                }}
                label={`Schritt ${index + 1}`}
                content={step.content}
                ingredients={ingredients}
                onChange={(content) =>
                  setSteps((list) => list.map((s) => (s.id === step.id ? { ...s, content } : s)))
                }
                onEnter={() => addStep(step.id)}
                onChip={setChip}
              />
            </div>
          ))}
          <ListGroup>
            <ActionRow icon={PlusIcon} onClick={() => addStep()}>
              Schritt hinzufügen
            </ActionRow>
          </ListGroup>
        </FormGroup>

        <FormGroup label="Weitere Angaben">
          <ListGroup>
            <NumberRow label="Zubereitungszeit" unit="Min." value={total} onChange={setTotal} />
            <NumberRow label="Davon Vorbereitung" unit="Min." value={prep} onChange={setPrep} />
            <NumberRow label="Davon Garzeit" unit="Min." value={cook} onChange={setCook} />
            <NumberRow label="Pro Portion" unit="kcal" value={kcal} onChange={setKcal} />
            <FormRow label="Ernährung" as="label">
              <select
                className="row-select"
                value={diet}
                onChange={(e) => setDiet(e.target.value as RecipeDiet | '')}
              >
                <option value="">Keine Angabe</option>
                {recipeDietIds.map((d) => (
                  <option key={d} value={d}>
                    {recipeDiets[d]}
                  </option>
                ))}
              </select>
            </FormRow>
          </ListGroup>
        </FormGroup>
      </form>

      <Sheet title="Zutat einfügen" open={picking !== null} onClose={() => setPicking(null)}>
        <ListGroup even>
          {ingredients.map((i) => (
            <ListRow
              key={i.id}
              label={i.name}
              value={ingredientQuantity(i, 1)}
              chevron={false}
              onClick={() => {
                const target = picking;
                setPicking(null);
                // erst schließen, dann hat das Feld den Fokus wieder
                requestAnimationFrame(() =>
                  editors.current.get(target ?? '')?.insert(newReference(i, steps), i),
                );
              }}
            />
          ))}
        </ListGroup>
      </Sheet>

      <Sheet title="Zutat im Schritt" open={chip !== null} onClose={() => setChip(null)} ownHeader>
        {chip && (
          <ChipForm
            edit={chip}
            ingredient={ingredients.find((i) => i.id === chip.segment.ingredientId)}
            onDone={() => setChip(null)}
          />
        )}
      </Sheet>

      <Sheet title="Zutat" open={editing !== null} onClose={() => setEditing(null)} ownHeader>
        {editing && (
          <IngredientForm
            key={editing.id}
            ingredient={editing}
            onSave={(next) => {
              setIngredients((list) => list.map((i) => (i.id === next.id ? next : i)));
              setEditing(null);
            }}
            onDelete={() => {
              setIngredients((list) => list.filter((i) => i.id !== editing.id));
              setEditing(null);
            }}
            onClose={() => setEditing(null)}
          />
        )}
      </Sheet>
    </>
  );
}

const unitLabel = (unit: QuantityUnit) =>
  unit === 'none' ? 'Ohne Einheit' : quantityUnits[unit].many;

function IngredientForm({
  ingredient,
  onSave,
  onDelete,
  onClose,
}: {
  ingredient: RecipeIngredient;
  onSave: (ingredient: RecipeIngredient) => void;
  onDelete: () => void;
  onClose: () => void;
}) {
  const [name, setName] = useState(ingredient.name);
  const [amount, setAmount] = useState(
    ingredient.amount === null ? '' : formatAmount(ingredient.amount),
  );
  const [unit, setUnit] = useState<QuantityUnit>(ingredient.unit);
  const [note, setNote] = useState(ingredient.note ?? '');
  const [scalable, setScalable] = useState(ingredient.scalable);
  const [error, setError] = useState<Error | null>(null);

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    const parsed = amount.trim() ? parseAmount(amount) : null;
    if (!name.trim()) return setError(new Error('Bitte die Zutat benennen'));
    if (amount.trim() && parsed === null) {
      return setError(new Error('Bitte die Menge als Zahl angeben, z. B. 1,5'));
    }
    onSave({
      ...ingredient,
      name: name.trim(),
      amount: parsed,
      unit,
      note: note.trim() || null,
      scalable,
    });
  }

  return (
    <form onSubmit={onSubmit} noValidate autoComplete="off">
      <EntryHeader title="Zutat" saveLabel="Übernehmen" onClose={onClose} />
      <FormError error={error} />
      <ListGroup>
        <TitleInput label="Zutat" value={name} onChange={setName} maxLength={120} />
        <FormRow label="Menge" as="label">
          <input
            className="row-input"
            inputMode="decimal"
            placeholder="ohne"
            maxLength={9}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
        </FormRow>
        <FormRow label="Einheit" as="label">
          <select
            className="row-select"
            value={unit}
            onChange={(e) => setUnit(e.target.value as QuantityUnit)}
          >
            {unitIds.map((u) => (
              <option key={u} value={u}>
                {unitLabel(u)}
              </option>
            ))}
          </select>
        </FormRow>
        <FormRow label="Zusatz" as="label">
          <input
            className="row-input"
            placeholder="z. B. fein gehackt"
            maxLength={120}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </FormRow>
        <SwitchRow label="Mit Portionen umrechnen" checked={scalable} onChange={setScalable} />
      </ListGroup>
      <ListGroup>
        <ActionRow centered onClick={onDelete}>
          Zutat entfernen
        </ActionRow>
      </ListGroup>
    </form>
  );
}

/** Wie viel einer Zutat dieser Schritt braucht und wie sie im Satz heißt */
function ChipForm({
  edit,
  ingredient,
  onDone,
}: {
  edit: ChipEdit;
  ingredient: RecipeIngredient | undefined;
  onDone: () => void;
}) {
  const { segment } = edit;
  const whole = ingredient?.amount ?? null;
  const [mention, setMention] = useState(segment.mention ?? false);
  const [amount, setAmount] = useState(
    whole === null ? '' : formatAmount(Math.round(whole * (segment.share ?? 1) * 100) / 100),
  );
  const [label, setLabel] = useState(segment.label ?? '');
  const [error, setError] = useState<Error | null>(null);

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    let share: number | undefined;
    if (!mention && whole !== null) {
      const parsed = parseAmount(amount);
      if (parsed === null || parsed > whole * 1.005) {
        return setError(
          new Error(
            `Bitte eine Menge bis ${ingredient && ingredientQuantity(ingredient, 1)} angeben`,
          ),
        );
      }
      if (parsed < whole * 0.995) share = parsed / whole;
    }
    edit.apply({
      type: 'ingredient',
      ingredientId: segment.ingredientId,
      ...(share !== undefined ? { share } : {}),
      ...(mention ? { mention: true } : {}),
      ...(label.trim() ? { label: label.trim() } : {}),
    });
    onDone();
  }

  return (
    <form onSubmit={onSubmit} noValidate autoComplete="off">
      <EntryHeader title={ingredient?.name ?? 'Zutat'} saveLabel="Übernehmen" onClose={onDone} />
      <FormError error={error} />
      <ListGroup>
        <SwitchRow
          label="Nur erwähnen"
          detail="Ohne Menge, z. B. „den gekochten Reis“"
          checked={mention}
          onChange={setMention}
        />
        {!mention && whole !== null && ingredient && (
          <FormRow label="Menge in diesem Schritt" as="label">
            <input
              className="row-input"
              inputMode="decimal"
              maxLength={9}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
            <span className="muted">
              {ingredient.unit === 'none' ? '' : quantityUnits[ingredient.unit].many}
            </span>
          </FormRow>
        )}
        <FormRow label="Im Satz" as="label">
          <input
            className="row-input"
            placeholder={ingredient?.name}
            maxLength={120}
            value={label}
            onChange={(e) => setLabel(e.target.value)}
          />
        </FormRow>
      </ListGroup>
      <ListGroup>
        <ActionRow
          centered
          onClick={() => {
            edit.apply(null);
            onDone();
          }}
        >
          Aus dem Schritt entfernen
        </ActionRow>
      </ListGroup>
    </form>
  );
}
