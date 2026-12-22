import { useEffect, useRef, type ReactNode } from 'react';
import { XIcon } from '@phosphor-icons/react';
import { useSheetDrag } from '../lib/useSheetDrag';

/**
 * Bottom Sheet für Formulare (neues To-do, neuer Termin …) und den KI-Chat.
 * Nutzt das native <dialog>: Fokus bleibt im Sheet, Escape schließt. Oben ein Griff:
 * steht der Inhalt ganz oben, schließt ein Zug nach unten den Sheet.
 */
export function Sheet({
  title,
  open,
  onClose,
  className,
  children,
}: {
  title: string;
  open: boolean;
  onClose: () => void;
  /** Zusätzliche Klasse, z. B. für den Chat (volle Höhe) */
  className?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useSheetDrag(ref, open, onClose);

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
      className={className ? `sheet ${className}` : 'sheet'}
      aria-label={title}
      onClose={onClose}
      onClick={(e) => {
        // Klick auf den abgedunkelten Hintergrund schließt
        if (e.target === ref.current) onClose();
      }}
    >
      {open && (
        <div className="sheet-body" tabIndex={-1}>
          <span className="sheet-grabber" aria-hidden />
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
