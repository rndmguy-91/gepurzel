import {
  segmentText,
  type IngredientSegment,
  type RecipeIngredient,
  type StepSegment,
} from '@gepurzel/shared';

/**
 * Zubereitungsschritt im Editor: Text mit Zutaten als festen Bausteinen (contenteditable). Hier
 * die Umwandlung zwischen gespeicherten Abschnitten und dem, was im Feld steht.
 */

/** Unsichtbarer Halt für den Cursor vor und nach einem Baustein */
const CARET = '\u200b';

/** Wie viel einer Zutat die Schritte schon verbrauchen (1 = alles) */
export function usedShare(steps: readonly { content: StepSegment[] }[], id: string): number {
  let sum = 0;
  for (const { content } of steps) {
    for (const s of content) {
      if (s.type === 'ingredient' && s.ingredientId === id && !s.mention) sum += s.share ?? 1;
    }
  }
  return sum;
}

/** Neuer Verweis: bekommt, was noch übrig ist; ist nichts übrig, wird nur der Name genannt */
export function newReference(
  ingredient: RecipeIngredient,
  steps: readonly { content: StepSegment[] }[],
): IngredientSegment {
  const rest = 1 - usedShare(steps, ingredient.id);
  const base = { type: 'ingredient' as const, ingredientId: ingredient.id };
  if (ingredient.amount === null || rest > 0.995) return base;
  return rest > 0.005 ? { ...base, share: rest } : { ...base, mention: true };
}

/** Benachbarte Texte verbinden, leere und unsichtbare Zeichen entfernen */
export function tidy(segments: StepSegment[]): StepSegment[] {
  const out: StepSegment[] = [];
  for (const s of segments) {
    if (s.type === 'ingredient') {
      out.push(s);
      continue;
    }
    const value = s.value.replaceAll(CARET, '').replace(/[\u00a0\n\r\t]/g, ' ');
    const last = out.at(-1);
    if (!value) continue;
    if (last?.type === 'text') out[out.length - 1] = { type: 'text', value: last.value + value };
    else out.push({ type: 'text', value });
  }
  return out;
}

export function setChip(
  el: HTMLElement,
  segment: IngredientSegment,
  ingredient: RecipeIngredient | undefined,
): void {
  el.dataset['segment'] = JSON.stringify(segment);
  if (ingredient) el.textContent = segmentText(segment, ingredient, 1);
}

export function createChip(segment: IngredientSegment, ingredient: RecipeIngredient | undefined) {
  const el = document.createElement('span');
  el.className = 'ingredient-ref';
  el.contentEditable = 'false';
  el.setAttribute('role', 'button');
  setChip(el, segment, ingredient);
  return el;
}

export const chipSegment = (el: HTMLElement) =>
  JSON.parse(el.dataset['segment'] ?? 'null') as IngredientSegment | null;

export function render(
  root: HTMLElement,
  content: readonly StepSegment[],
  ingredients: readonly RecipeIngredient[],
): void {
  root.replaceChildren(
    ...content.map((s) =>
      s.type === 'text'
        ? document.createTextNode(s.value)
        : createChip(
            s,
            ingredients.find((i) => i.id === s.ingredientId),
          ),
    ),
  );
  if (root.lastChild instanceof HTMLElement) root.append(CARET);
}

export function read(root: Node): StepSegment[] {
  const out: StepSegment[] = [];
  for (const node of root.childNodes) {
    if (node.nodeType === Node.TEXT_NODE) out.push({ type: 'text', value: node.textContent ?? '' });
    else if (node instanceof HTMLElement) {
      const segment = chipSegment(node);
      if (segment) out.push(segment);
      else if (node.tagName === 'BR') out.push({ type: 'text', value: ' ' });
      else out.push(...read(node));
    }
  }
  return tidy(out);
}

/** Fügt den Baustein an der gemerkten Cursorposition ein, sonst am Ende */
export function insertChip(root: HTMLElement, range: Range | null, chip: HTMLElement): void {
  let at = range;
  if (!at || !root.contains(at.commonAncestorContainer)) {
    at = document.createRange();
    at.selectNodeContents(root);
    at.collapse(false);
  }
  at.deleteContents();
  // Leerzeichen zum Nachbarwort ergänzen, wenn keins da ist
  const before = document.createRange();
  before.selectNodeContents(root);
  before.setEnd(at.startContainer, at.startOffset);
  const text = before.toString().replaceAll(CARET, '');
  const after = document.createTextNode(' ');
  at.insertNode(after);
  at.insertNode(chip);
  if (text && !/[\s(„]$/.test(text)) chip.before(' ');
  const next = after.nextSibling?.textContent ?? '';
  if (/^[\s.,;:!?)“]/.test(next)) after.data = CARET;
  const selection = getSelection();
  selection?.removeAllRanges();
  const caret = document.createRange();
  caret.setStart(after, after.length);
  selection?.addRange(caret);
}
