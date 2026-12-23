import { MinusIcon, PlusIcon } from '@phosphor-icons/react';

/** Kompakte Plus-/Minus-Steuerung für kleine ganze Zahlen, z. B. Portionen */
export function Stepper({
  label,
  value,
  min = 1,
  max,
  unit,
  onChange,
}: {
  label: string;
  value: number;
  min?: number;
  max: number;
  /** Wort hinter der Zahl, z. B. „Portionen“ */
  unit?: string;
  onChange: (value: number) => void;
}) {
  return (
    <span className="stepper" role="group" aria-label={label}>
      <button
        type="button"
        className="icon-button compact subtle"
        aria-label={`${label}: weniger`}
        disabled={value <= min}
        onClick={() => onChange(value - 1)}
      >
        <MinusIcon className="icon-xs" weight="bold" aria-hidden />
      </button>
      <output>
        {value}
        {unit && ` ${unit}`}
      </output>
      <button
        type="button"
        className="icon-button compact subtle"
        aria-label={`${label}: mehr`}
        disabled={value >= max}
        onClick={() => onChange(value + 1)}
      >
        <PlusIcon className="icon-xs" weight="bold" aria-hidden />
      </button>
    </span>
  );
}
