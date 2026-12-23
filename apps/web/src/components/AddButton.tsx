import { PlusIcon } from '@phosphor-icons/react';

/** Das Plus, überall gleich: rund, in der Primärfarbe, so hoch wie die Chips daneben */
export const addButtonClass = 'icon-button compact primary';

export function AddButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      className={addButtonClass}
      aria-label={label}
      title={label}
      onClick={onClick}
    >
      <PlusIcon className="icon-sm" weight="bold" aria-hidden />
    </button>
  );
}
