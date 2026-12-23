import { memo, useEffect, useRef, useState, type ReactNode } from 'react';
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
  action,
  children,
}: {
  title: string;
  open: boolean;
  onClose: () => void;
  /** Zusätzliche Klasse, z. B. für den Chat (volle Höhe) */
  className?: string;
  /** Der Inhalt bringt seine Kopfzeile selbst mit (EntryHeader) */
  ownHeader?: boolean;
  /** Knopf oder Menü links neben „Schließen“ */
  action?: ReactNode;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useSheetDrag(ref, open, onClose);
  /** Selbst geschlossen, `close` des Browsers steht noch aus (kommt verzögert) */
  const ownCloses = useRef(0);
  const isOpen = useRef(open);

  // Der Inhalt bleibt stehen, bis der Sheet hinausgeglitten ist. Jedes Öffnen beginnt frisch.
  const [view, setView] = useState({ open, mounted: open, session: 0 });
  if (view.open !== open) {
    setView({ open, mounted: true, session: open ? view.session + 1 : view.session });
  }
  const closing = view.mounted && !open;

  useEffect(() => {
    isOpen.current = open;
    const dialog = ref.current;
    if (!dialog || !open) return;
    dialog.style.transform = '';
    if (!dialog.open) dialog.showModal();
    // Erstes Feld mit data-autofocus fokussieren. Ohne eins den Sheet selbst: showModal setzt
    // den Fokus sonst auf „Schließen“, das dann mit Fokusrahmen vorausgewählt aussieht
    const target =
      dialog.querySelector<HTMLElement>('[data-autofocus]') ??
      dialog.querySelector<HTMLElement>('.sheet-body');
    target?.focus({ preventScroll: true });
  }, [open]);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog || !closing) return;
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      if (dialog.open) {
        ownCloses.current += 1;
        dialog.close();
      }
      dialog.style.transform = '';
      setView((v) => (v.open ? v : { ...v, mounted: false }));
    };
    // Tastatur gleich mit schließen, nicht erst danach
    const focused = document.activeElement;
    if (focused instanceof HTMLElement && dialog.contains(focused)) focused.blur();
    void Promise.allSettled(dialog.getAnimations().map((a) => a.finished)).then(finish);
    // Im Hintergrund laufen Animationen nicht weiter
    const timer = window.setTimeout(finish, CLOSE_TIMEOUT_MS);
    return () => {
      done = true;
      window.clearTimeout(timer);
    };
  }, [closing]);

  return (
    <dialog
      ref={ref}
      className={className ? `sheet ${className}` : 'sheet'}
      aria-label={title}
      data-closing={closing || undefined}
      onCancel={(e) => {
        // Escape und Zurück-Geste: über onClose, damit der Sheet hinausgleitet
        if (e.target !== e.currentTarget) return;
        e.preventDefault();
        if (open) onClose();
      }}
      onClose={(e) => {
        // React reicht `close` auch aus einem darin geöffneten Sheet hoch
        if (e.target !== e.currentTarget) return;
        // Nur melden, was der Browser trotzdem selbst geschlossen hat
        if (ownCloses.current > 0) ownCloses.current -= 1;
        else if (open) {
          onClose();
          // Schließen abgelehnt („Änderungen verwerfen?“ – nein): wieder zeigen
          requestAnimationFrame(() => {
            if (isOpen.current && ref.current && !ref.current.open) ref.current.showModal();
          });
        }
      }}
      onClick={(e) => {
        // Klick auf den abgedunkelten Hintergrund schließt
        if (open && e.target === ref.current) onClose();
      }}
    >
      {view.mounted && (
        <SheetContent key={view.session} live={open}>
          <div className="sheet-body" tabIndex={-1}>
            <span className="sheet-grabber" aria-hidden />
            {!ownHeader && <SheetHeader title={title} action={action} onClose={onClose} />}
            {children}
          </div>
        </SheetContent>
      )}
    </dialog>
  );
}

/** Spätestens dann ist der Sheet zu, auch ohne Ende der Animation */
const CLOSE_TIMEOUT_MS = 600;

/** Behält beim Hinausgleiten den letzten Inhalt, auch wenn die Seite ihn schon geleert hat */
const SheetContent = memo(
  function SheetContent({ children }: { live: boolean; children: ReactNode }) {
    return children;
  },
  (_, next) => !next.live,
);

/** Einfache Kopfzeile: Titel, rechts ✕. Auf Unterseiten (PageStack) links „Zurück“. */
export function SheetHeader({
  title,
  action,
  onBack,
  onClose,
}: {
  title: string;
  action?: ReactNode;
  onBack?: () => void;
  onClose: () => void;
}) {
  return (
    <header className="sheet-header">
      {onBack && (
        <button type="button" className="icon-button surface" aria-label="Zurück" onClick={onBack}>
          <CaretLeftIcon className="icon-sm" weight="bold" aria-hidden />
        </button>
      )}
      <h2>{title}</h2>
      {action}
      <button
        type="button"
        className="icon-button surface"
        aria-label="Schließen"
        onClick={onClose}
      >
        <XIcon className="icon-sm" weight="bold" aria-hidden />
      </button>
    </header>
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
