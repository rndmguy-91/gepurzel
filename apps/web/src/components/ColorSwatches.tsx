import { todoColorLabels, todoColors, type TodoColor } from '@gepurzel/shared';

/**
 * Farbauswahl als Kreise: „Keine“ und die Farben, die Information tragen (Erinnerungen und
 * Import: welche Mülltonne; Projekte: welches Projekt, dort mit eigenen `labels`).
 */
export function ColorSwatches({
  value,
  onChange,
  label = 'Farbe',
  labels = todoColorLabels,
}: {
  value: TodoColor | null;
  onChange: (color: TodoColor | null) => void;
  label?: string;
  labels?: Record<TodoColor, string>;
}) {
  return (
    <div className="swatches" role="radiogroup" aria-label={label}>
      {[null, ...todoColors].map((c) => (
        <button
          key={c ?? 'none'}
          type="button"
          role="radio"
          aria-checked={value === c}
          aria-label={c ? labels[c] : 'Keine Farbe'}
          title={c ? labels[c] : 'Keine Farbe'}
          className="choice swatch"
          data-color={c ?? 'none'}
          onClick={() => onChange(c)}
        />
      ))}
    </div>
  );
}
