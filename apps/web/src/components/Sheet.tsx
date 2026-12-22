import { useEffect, useRef, type ReactNode } from 'react';
import { XIcon } from '@phosphor-icons/react';

/**
 * Bottom Sheet für Formulare (neues To-do, neuer Termin …).
 * Nutzt das native <dialog>: Fokus bleibt im Sheet, Escape schließt.
 */
export function Sheet({
  title,
  open,
  onClose,
  children,
}: {
  title: string;
  open: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      // Erstes Feld mit data-autofocus fokussieren. Ohne eins den Sheet selbst: showModal setzt
      // den Fokus sonst auf „Schließen“, das dann mit Fokusrahmen vorausgewählt aussieht
      const target =
        dialog.querySelector<HTMLElement>('[data-autofocus]') ??
        dialog.querySelector<HTMLElement>('.sheet-body');
      target?.focus({ preventScroll: true });
    }
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className="sheet"
      aria-label={title}
      onClose={onClose}
      onClick={(e) => {
        // Klick auf den abgedunkelten Hintergrund schließt
        if (e.target === ref.current) onClose();
      }}
    >
      {open && (
        <div className="sheet-body" tabIndex={-1}>
          <header className="sheet-header">
            <h2>{title}</h2>
            <button type="button" className="icon-plain" aria-label="Schließen" onClick={onClose}>
              <XIcon className="icon-md" aria-hidden />
            </button>
          </header>
          {children}
        </div>
      )}
    </dialog>
  );
}
