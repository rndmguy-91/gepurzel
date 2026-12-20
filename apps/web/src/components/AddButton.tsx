import { PlusIcon } from '@phosphor-icons/react';

/** Runder schwarzer Plus-Button oben rechts im Seitenkopf. */
export function AddButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" className="fab" aria-label={label} title={label} onClick={onClick}>
      <PlusIcon className="icon-md" weight="bold" aria-hidden />
    </button>
  );
}
