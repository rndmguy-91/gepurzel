import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import { prefersReducedMotion } from '../lib/reducedMotion';

/**
 * Seiten innerhalb eines Sheets (Hauptansicht → Detail → Detail), ohne zweites Fenster.
 * Tiefer geht es von rechts herein, zurück von links. Beim Zurückgehen steht die vorige Seite wieder an ihrer Scrollposition. Escape geht
 * eine Seite zurück, statt den Sheet zu schließen.
 * Die Seiten halten keinen eigenen Zustand: der Entwurf liegt im Formular darüber.
 */
export function PageStack({
  page,
  depth,
  onBack,
  children,
}: {
  /** Kennung der gezeigten Seite */
  page: string;
  /** 0 = Hauptansicht */
  depth: number;
  onBack: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const shown = useRef({ page, depth });
  const scroll = useRef<number[]>([]);

  // Scrollposition der gezeigten Seite merken (fürs Zurückgehen)
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const sheet = el.closest('dialog');
    const onScroll = () => {
      if (sheet) scroll.current[shown.current.depth] = sheet.scrollTop;
    };
    sheet?.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      sheet?.removeEventListener('scroll', onScroll);
    };
  }, []);

  useLayoutEffect(() => {
    const el = ref.current;
    const before = shown.current;
    if (!el || before.page === page) return;
    const forward = depth > before.depth;
    shown.current = { page, depth };
    const sheet = el.closest('dialog');
    if (sheet) sheet.scrollTop = forward ? 0 : (scroll.current[depth] ?? 0);
    const content = el.firstElementChild as HTMLElement | null;
    content?.focus({ preventScroll: true });
    if (prefersReducedMotion()) return;
    const style = getComputedStyle(document.documentElement);
    const timing = {
      duration: parseFloat(style.getPropertyValue('--duration-slow')) || 280,
      easing: style.getPropertyValue('--easing-emphasized').trim() || 'ease',
    };
    content?.animate(
      [
        { transform: `translateX(${forward ? 48 : -48}px)`, opacity: 0 },
        { transform: 'none', opacity: 1 },
      ],
      timing,
    );
  }, [page, depth]);

  return (
    <div
      ref={ref}
      className="sheet-pages"
      onKeyDown={(e) => {
        if (e.key !== 'Escape' || depth === 0) return;
        e.preventDefault();
        e.stopPropagation();
        onBack();
      }}
    >
      <div key={page} className="sheet-page" tabIndex={-1}>
        {children}
      </div>
    </div>
  );
}

/** Klappt Zeilen weich auf und zu (z. B. die Einstellungen einer Aufgabe) */
export function Collapse({ open, children }: { open: boolean; children: ReactNode }) {
  return (
    <div className={open ? 'collapse open' : 'collapse'} inert={!open}>
      <div className="collapse-clip">{children}</div>
    </div>
  );
}
