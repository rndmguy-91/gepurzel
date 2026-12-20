import type { Icon } from '@phosphor-icons/react';
import type { ReactNode } from 'react';

/** Platzhalter für Bereiche ohne Inhalt, mit Symbol, Titel und kurzer Erklärung. */
export function EmptyState({
  icon: StateIcon,
  title,
  children,
}: {
  icon: Icon;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="empty-state">
      <StateIcon weight="light" aria-hidden />
      <h3>{title}</h3>
      {children && <p>{children}</p>}
    </div>
  );
}
