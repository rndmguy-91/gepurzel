import { useEffect, useRef, useState } from 'react';
import { ArrowLeftIcon, type Icon } from '@phosphor-icons/react';

export interface ChipNode {
  value: string;
  label: string;
  children?: ChipNode[];
}

/**
 * Unterseiten als Chip-Reihe unter der Überschrift (wie in der Spotify-Bibliothek).
 * - Oberste Ebene: alle Bereiche nebeneinander.
 * - Nach dem Antippen: links ein Zurück-Chip, dann der gewählte Bereich (schwarz) und
 *   rechts daneben dessen Unterbereiche, falls es welche gibt.
 * Zurück geht immer genau eine Ebene nach oben.
 * Passt die Reihe nicht auf den Bildschirm, scrollt sie seitlich und blendet rechts weich
 * aus, solange dort noch Chips verborgen sind.
 */
export function ChipNav({
  label,
  items,
  path,
  onNavigate,
  home,
}: {
  label: string;
  /**
   * Icon des Bereichs (z. B. Essen) ganz links in der Reihe, nur auf der obersten Ebene:
   * zeigt, wo man ist. Sobald ein Bereich gewählt ist, steht dort der Zurück-Chip.
   */
  home?: { icon: Icon; label: string };
  items: ChipNode[];
  /** gewählte Bereiche von oben nach unten, z. B. ['rezepte', 'favoriten'] */
  path: string[];
  onNavigate: (path: string[]) => void;
}) {
  // Gewählte Knoten entlang des Pfads auflösen
  const chain: ChipNode[] = [];
  let level = items;
  for (const value of path) {
    const node = level.find((n) => n.value === value);
    if (!node) break;
    chain.push(node);
    level = node.children ?? [];
  }
  const options = chain.length === 0 ? items : (chain.at(-1)?.children ?? []);

  const ref = useRef<HTMLElement>(null);
  const [moreRight, setMoreRight] = useState(false);
  const chipCount = chain.length + options.length;
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => setMoreRight(el.scrollWidth - el.scrollLeft - el.clientWidth > 1);
    update();
    el.addEventListener('scroll', update, { passive: true });
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => {
      el.removeEventListener('scroll', update);
      observer.disconnect();
    };
  }, [chipCount]);

  return (
    <nav ref={ref} className={moreRight ? 'chip-nav fade-right' : 'chip-nav'} aria-label={label}>
      {home && chain.length === 0 && (
        <button
          type="button"
          className="chip-home"
          aria-label={`${home.label}: Übersicht`}
          aria-current="page"
          onClick={() => onNavigate([])}
        >
          {/* wie der aktive Tab unten: gefülltes Icon, gleiche Größe */}
          <home.icon className="icon-md" weight="fill" aria-hidden />
        </button>
      )}
      {chain.length > 0 && (
        <button
          type="button"
          className="chip chip-back"
          aria-label="Zurück"
          onClick={() => onNavigate(chain.slice(0, -1).map((n) => n.value))}
        >
          <ArrowLeftIcon className="icon-sm" weight="bold" aria-hidden />
        </button>
      )}
      {chain.map((node, i) => (
        <button
          key={node.value}
          type="button"
          className="chip selected"
          aria-current={i === chain.length - 1 ? 'page' : undefined}
          onClick={() => onNavigate(chain.slice(0, i + 1).map((n) => n.value))}
        >
          {node.label}
        </button>
      ))}
      {options.map((node) => (
        <button
          key={node.value}
          type="button"
          className="chip"
          onClick={() => onNavigate([...chain.map((n) => n.value), node.value])}
        >
          {node.label}
        </button>
      ))}
    </nav>
  );
}
