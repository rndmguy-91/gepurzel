import { useEffect, useImperativeHandle, useLayoutEffect, useRef, type Ref } from 'react';
import type { IngredientSegment, RecipeIngredient, StepSegment } from '@gepurzel/shared';
import { chipSegment, createChip, insertChip, read, render, setChip } from './stepDom';

export type StepEditorHandle = {
  focus: () => void;
  /** Zutat an der letzten Cursorposition einfügen */
  insert: (segment: IngredientSegment, ingredient: RecipeIngredient) => void;
};
/** Angetippter Baustein: ändern oder entfernen (null) */
export type ChipEdit = {
  segment: IngredientSegment;
  apply: (segment: IngredientSegment | null) => void;
};

/**
 * Textfeld eines Zubereitungsschritts. Zutaten stehen als Bausteine im Satz, ihre Menge kommt
 * immer aus der Zutatenliste. Der Text gehört beim Tippen dem Browser, React liest nur mit.
 */
export function StepEditor({
  ref,
  label,
  content,
  ingredients,
  onChange,
  onEnter,
  onChip,
}: {
  ref: Ref<StepEditorHandle>;
  label: string;
  content: StepSegment[];
  ingredients: RecipeIngredient[];
  onChange: (content: StepSegment[]) => void;
  /** Enter: nächster Schritt */
  onEnter: () => void;
  onChip: (edit: ChipEdit) => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const range = useRef<Range | null>(null);
  const initial = useRef({ content, ingredients });
  const change = useRef(onChange);
  useEffect(() => {
    change.current = onChange;
  });

  useLayoutEffect(() => {
    if (root.current) render(root.current, initial.current.content, initial.current.ingredients);
  }, []);

  // Zutat umbenannt oder Menge geändert: Bausteine nachziehen. Gelöscht: Text bleibt stehen.
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    let removed = false;
    for (const chip of el.querySelectorAll<HTMLElement>('.ingredient-ref')) {
      const segment = chipSegment(chip);
      const ingredient = ingredients.find((i) => i.id === segment?.ingredientId);
      if (segment && ingredient) setChip(chip, segment, ingredient);
      else {
        chip.replaceWith(chip.textContent ?? '');
        removed = true;
      }
    }
    if (removed) change.current(read(el));
  }, [ingredients]);

  const emit = () => root.current && change.current(read(root.current));

  // Cursor merken: beim Aussuchen der Zutat verliert das Feld ihn
  useEffect(() => {
    const remember = () => {
      const selection = getSelection();
      if (!selection?.rangeCount || !root.current) return;
      const current = selection.getRangeAt(0);
      if (root.current.contains(current.commonAncestorContainer))
        range.current = current.cloneRange();
    };
    document.addEventListener('selectionchange', remember);
    return () => document.removeEventListener('selectionchange', remember);
  }, []);

  useImperativeHandle(ref, () => ({
    focus: () => root.current?.focus(),
    insert: (segment, ingredient) => {
      if (!root.current) return;
      insertChip(root.current, range.current, createChip(segment, ingredient));
      root.current.focus();
      emit();
    },
  }));

  return (
    <div
      ref={root}
      className="step-input"
      contentEditable
      suppressContentEditableWarning
      role="textbox"
      aria-multiline="true"
      aria-label={label}
      data-placeholder="Was ist zu tun?"
      data-empty={content.length === 0 || undefined}
      enterKeyHint="next"
      onInput={emit}
      onKeyDown={(e) => {
        if (e.key !== 'Enter' || e.nativeEvent.isComposing) return;
        e.preventDefault();
        onEnter();
      }}
      onPaste={(e) => {
        e.preventDefault();
        const text = e.clipboardData.getData('text/plain').replace(/\s+/g, ' ');
        const selection = getSelection();
        if (!selection?.rangeCount) return;
        const at = selection.getRangeAt(0);
        at.deleteContents();
        at.insertNode(document.createTextNode(text));
        at.collapse(false);
        emit();
      }}
      onClick={(e) => {
        const chip = (e.target as HTMLElement).closest<HTMLElement>('.ingredient-ref');
        const segment = chip && chipSegment(chip);
        if (!chip || !segment) return;
        onChip({
          segment,
          apply: (next) => {
            if (next) {
              setChip(
                chip,
                next,
                ingredients.find((i) => i.id === next.ingredientId),
              );
            } else chip.remove();
            emit();
          },
        });
      }}
    />
  );
}
