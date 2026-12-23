import type { ReactNode } from 'react';
import type { Icon } from '@phosphor-icons/react';
import { ChipNav, type ChipNode } from './ChipNav';

/**
 * Erste Zeile einer Seite mit Unterbereichen (z. B. Essen), wiederverwendbar für jeden Tab:
 * - keine sichtbare Überschrift (der aktive Tab unten zeigt den Bereich; für Screenreader
 *   bleibt eine unsichtbare h1)
 * - links die Chip-Reihe: auf der obersten Ebene mit dem Icon des Bereichs vorne, darunter
 *   mit Zurück-Chip; sie scrollt seitlich und blendet rechts weich aus
 * - rechts feste Knöpfe (`action`), ganz außen das Plus; daneben höchstens einer für die
 *   Ansicht (z. B. Vorgaben des Wochenplans)
 */
export function PageToolbar({
  title,
  icon,
  items,
  path,
  onNavigate,
  action,
  flat,
}: {
  title: string;
  icon: Icon;
  items: ChipNode[];
  path: string[];
  onNavigate: (path: string[]) => void;
  action?: ReactNode;
  /** Bereiche der obersten Ebene immer zeigen (siehe ChipNav) */
  flat?: boolean;
}) {
  return (
    <header className="page-toolbar">
      <h1 className="visually-hidden">{title}</h1>
      <ChipNav
        label={`Bereiche von ${title}`}
        home={{ icon, label: title }}
        items={items}
        path={path}
        onNavigate={onNavigate}
        flat={flat}
      />
      {action}
    </header>
  );
}
