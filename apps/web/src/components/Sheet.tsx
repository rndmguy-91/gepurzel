import { useEffect, useRef, type ReactNode } from 'react';
import { CaretLeftIcon, CheckIcon, XIcon } from '@phosphor-icons/react';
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
  ownHeader = false,
  children,
}: {
  title: string;
  open: boolean;
  onClose: () => void;
  /** Zusätzliche Klasse, z. B. für den Chat (volle Höhe) */
  className?: string;
  /** Der Inhalt bringt seine Kopfzeile selbst mit (EntryHeader) */
  ownHeader?: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useSheetDrag(ref, open, onClose);
  /** Selbst geschlossen, `close` des Browsers steht noch aus (kommt verzögert) */
  const ownCloses = useRef(0);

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
    if (!open && dialog.open) {
      ownCloses.current += 1;
      dialog.close();
    }
  }, [open]);

  return (
    <dialog
      ref={ref}
      className={className ? `sheet ${className}` : 'sheet'}
      aria-label={title}
      onClose={() => {
        // Nur melden, was der Browser geschlossen hat (Escape). Sonst schlösse ein verspätetes
        // Ereignis den Sheet, wenn er inzwischen wieder offen ist.
        if (ownCloses.current > 0) ownCloses.current -= 1;
        else onClose();
      }}
      onClick={(e) => {
        // Klick auf den abgedunkelten Hintergrund schließt
        if (e.target === ref.current) onClose();
      }}
    >
      {open && (
        <div className="sheet-body" tabIndex={-1}>
          <span className="sheet-grabber" aria-hidden />
          {!ownHeader && (
            <header className="sheet-header">
              <h2>{title}</h2>
              <button
                type="button"
                className="icon-button surface"
                aria-label="Schließen"
                onClick={onClose}
              >
                <XIcon className="icon-sm" weight="bold" aria-hidden />
              </button>
            </header>
          )}
          {children}
        </div>
      )}
    </dialog>
  );
}

/**
 * Kopfzeile für Einträge (Termin, Aufgabe …): links ✕, mittig der Titel mit optionaler
 * Unterzeile, rechts der Haken. Bleibt beim Scrollen stehen. Ohne `onSave` sendet der Haken das
 * umgebende Formular ab. In Detailansichten (`back`) links „Zurück“, und der Haken übernimmt
 * nur in den Entwurf. Dazu `<Sheet ownHeader>`.
 */
export function EntryHeader({
  title,
  subtitle,
  saveLabel,
  disabled,
  back = false,
  onSave,
  onClose,
}: {
  title: string;
  subtitle?: string | null;
  saveLabel: string;
  disabled?: boolean;
  back?: boolean;
  onSave?: () => void;
  onClose: () => void;
}) {
  return (
    <header className="sheet-header with-save">
      <button
        type="button"
        className="icon-button surface"
        aria-label={back ? 'Zurück' : 'Schließen'}
        onClick={onClose}
      >
        {back ? (
          <CaretLeftIcon className="icon-sm" weight="bold" aria-hidden />
        ) : (
          <XIcon className="icon-sm" weight="bold" aria-hidden />
        )}
      </button>
      <div className="sheet-heading">
        <h2>{title}</h2>
        {subtitle && <p role={back ? undefined : 'status'}>{subtitle}</p>}
      </div>
      <button
        type={onSave ? 'button' : 'submit'}
        className="icon-button primary"
        aria-label={saveLabel}
        disabled={disabled}
        onClick={onSave}
      >
        <CheckIcon className="icon-sm" weight="bold" aria-hidden />
      </button>
    </header>
  );
}
