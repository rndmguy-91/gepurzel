import { todoColorLabels, todoColors, type TodoColor } from '@gepurzel/shared';

/**
 * Farbauswahl als Kreise (Erinnerungen, Import): „Keine“ und die Farben, die Information
 * tragen (z. B. welche Mülltonne). Dieselben Farben wie die Erinnerungskarten.
 */
export function ColorSwatches({
  value,
  onChange,
  label = 'Farbe',
}: {
  value: TodoColor | null;
  onChange: (color: TodoColor | null) => void;
  label?: string;
}) {
  return (
    <div className="swatches" role="radiogroup" aria-label={label}>
      <button
        type="button"
        role="radio"
        aria-checked={value === null}
        aria-label="Keine Farbe"
        className="swatch"
        data-color="none"
        onClick={() => onChange(null)}
      />
      {todoColors.map((c) => (
        <button
          key={c}
          type="button"
          role="radio"
          aria-checked={value === c}
          aria-label={todoColorLabels[c]}
          title={todoColorLabels[c]}
          className="swatch"
          data-color={c}
          onClick={() => onChange(c)}
        />
      ))}
    </div>
  );
}
