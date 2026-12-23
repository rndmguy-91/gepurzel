import type { ReactNode } from 'react';
import { CaretRightIcon, PlusIcon } from '@phosphor-icons/react';
import { Link } from 'react-router';

/** Abschnitt einer Seite: Überschrift auf dem Hintergrund, rechts eine Aktion, darunter Inhalt */
export function Section({
  title,
  action,
  children,
}: {
  title: ReactNode;
  /** meist eine `SectionAction` */
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="section">
      <div className="section-head">
        <h2 className="section-title">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

/** Aktion rechts neben einer Abschnittsüberschrift: weiterführend (`to`) oder „Neu“ (`onClick`) */
export function SectionAction({
  to,
  onClick,
  children,
}: {
  to?: string;
  onClick?: () => void;
  children: ReactNode;
}) {
  if (to !== undefined) {
    return (
      <Link to={to} className="text-button">
        {children} <CaretRightIcon className="icon-xs" weight="bold" aria-hidden />
      </Link>
    );
  }
  return (
    <button type="button" className="text-button" onClick={onClick}>
      <PlusIcon className="icon-xs" weight="bold" aria-hidden /> {children}
    </button>
  );
}
