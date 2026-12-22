import { useId, useState, type ReactNode } from 'react';
import { CaretDownIcon } from '@phosphor-icons/react';

/**
 * Kasten mit Schalter (z. B. „Termin“ und „Aufgabe“ im Dialog „Neuer Eintrag“).
 * Links der Schalter, daneben Titel und Zusammenfassung, rechts der Pfeil.
 * Aus: nur die Kopfzeile; Antippen der Kopfzeile oder des Schalters schaltet ein.
 * An: der Inhalt fährt darunter auf; die Kopfzeile klappt ihn auf und zu.
 * Der Inhalt bleibt gerendert (auch aus), damit Auf- und Zuklappen weich animiert wird.
 * `locked`: der Schalter lässt sich nicht bedienen.
 */
export function ToggleBox({
  title,
  summary,
  on,
  onToggle,
  locked = false,
  children,
}: {
  title: string;
  summary?: string | null;
  on: boolean;
  onToggle: (on: boolean) => void;
  locked?: boolean;
  children?: ReactNode;
}) {
  const [open, setOpen] = useState(true);
  const bodyId = useId();
  const expanded = on && open;

  function toggle(next: boolean) {
    onToggle(next);
    if (next) setOpen(true);
  }

  return (
    <section className={on ? 'toggle-box on' : 'toggle-box'}>
      <div className="toggle-box-head">
        <input
          type="checkbox"
          role="switch"
          className="switch"
          aria-label={title}
          checked={on}
          disabled={locked}
          onChange={(e) => toggle(e.target.checked)}
        />
        <button
          type="button"
          className="toggle-box-title"
          aria-expanded={on ? expanded : undefined}
          aria-controls={bodyId}
          disabled={!on && locked}
          onClick={() => (on ? setOpen((o) => !o) : toggle(true))}
        >
          <span>
            {title}
            {on && summary && <small>{summary}</small>}
          </span>
          <CaretDownIcon
            className={expanded ? 'icon-sm toggle-box-caret' : 'icon-sm toggle-box-caret closed'}
            weight="bold"
            aria-hidden
          />
        </button>
      </div>
      {children && (
        <div
          className={expanded ? 'toggle-box-body open' : 'toggle-box-body'}
          id={bodyId}
          inert={!expanded}
        >
          <div className="toggle-box-clip">
            <div className="toggle-box-content">{children}</div>
          </div>
        </div>
      )}
    </section>
  );
}
