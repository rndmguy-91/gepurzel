import { CheckIcon } from '@phosphor-icons/react';

/** Runder Abhak-Kreis mit großer Tippfläche. */
export function Checkbox({
  checked,
  label,
  onChange,
}: {
  checked: boolean;
  label: string;
  onChange: (checked: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      className={checked ? 'check checked' : 'check'}
      onClick={() => onChange(!checked)}
    >
      <span className="check-circle">{checked && <CheckIcon weight="bold" aria-hidden />}</span>
    </button>
  );
}
