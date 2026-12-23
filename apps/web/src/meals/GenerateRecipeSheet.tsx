import { useState, type FormEvent } from 'react';
import { MAX_SERVINGS, type RecipeContent, type RecipeDto } from '@gepurzel/shared';
import { FormError } from '../components/FormError';
import { FormRow, ListGroup } from '../components/List';
import { Notice } from '../components/Notice';
import { EntryHeader, Sheet } from '../components/Sheet';
import { Stepper } from '../components/Stepper';
import { NoteInput } from '../components/TitleInput';
import { useGenerateRecipe, useSaveRecipe } from '../data/hooks';
import { RecipeView } from './RecipeView';

/**
 * Rezept von der KI: neu oder als Variante eines vorhandenen (`base`, bleibt unverändert). Erst
 * ansehen, dann speichern oder mit anderem Wunsch noch einmal erzeugen.
 */
export function GenerateRecipeSheet({
  open,
  base = null,
  onClose,
  onSaved,
}: {
  open: boolean;
  base?: RecipeContent | null;
  onClose: () => void;
  onSaved?: (recipe: RecipeDto) => void;
}) {
  const title = base ? 'Mit Bla anpassen' : 'Rezept mit KI';
  return (
    <Sheet title={title} open={open} onClose={onClose} ownHeader>
      {open && <GenerateForm title={title} base={base} onDone={onClose} onSaved={onSaved} />}
    </Sheet>
  );
}

function GenerateForm({
  title,
  base,
  onDone,
  onSaved,
}: {
  title: string;
  base: RecipeContent | null;
  onDone: () => void;
  onSaved?: (recipe: RecipeDto) => void;
}) {
  const generate = useGenerateRecipe();
  const save = useSaveRecipe();
  const [prompt, setPrompt] = useState('');
  const [servings, setServings] = useState(base?.servings ?? 2);
  const [round, setRound] = useState(0);
  const recipe = generate.data;

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    generate.mutate({ prompt, servings, base }, { onSuccess: () => setRound((n) => n + 1) });
  }

  return (
    <form onSubmit={onSubmit} noValidate autoComplete="off">
      <EntryHeader
        title={title}
        subtitle={recipe ? 'Noch nicht gespeichert' : null}
        saveLabel="Rezept speichern"
        disabled={!recipe || generate.isPending || save.isPending}
        onSave={() =>
          recipe &&
          save.mutate(
            { content: recipe },
            {
              onSuccess: (saved) => {
                onDone();
                onSaved?.(saved);
              },
            },
          )
        }
        onClose={onDone}
      />
      <ListGroup>
        <NoteInput
          label="Wunsch"
          placeholder={
            base
              ? 'Was soll anders sein? z. B. ohne Pilze, schneller, vegetarisch'
              : 'Was soll es geben? z. B. etwas Cremiges mit Kartoffeln und Lauch'
          }
          value={prompt}
          onChange={setPrompt}
        />
        <FormRow label="Portionen">
          <Stepper label="Portionen" value={servings} max={MAX_SERVINGS} onChange={setServings} />
        </FormRow>
      </ListGroup>
      <FormError error={generate.error ?? save.error} />
      {generate.isPending && (
        <Notice>Das Rezept entsteht. Das dauert etwa eine halbe Minute.</Notice>
      )}
      <button
        type="submit"
        className={recipe ? 'button secondary block' : 'button block'}
        disabled={!prompt.trim() || generate.isPending}
      >
        {recipe ? 'Noch einmal erzeugen' : 'Rezept erzeugen'}
      </button>
      {recipe && !generate.isPending && <RecipeView key={round} recipe={recipe} imageId={null} />}
    </form>
  );
}
