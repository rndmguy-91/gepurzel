import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { CheckIcon, type Icon } from '@phosphor-icons/react';
import { ListRow } from './List';

export type MenuItem<T extends string> = { value: T; label: string; icon?: Icon };
/** Befehl unter den Auswahlpunkten (z. B. „Neuer Markt“) oder ein reines Befehlsmenü (Plus) */
export type MenuAction = {
  label: string;
  icon?: Icon;
  onSelect: () => void;
  /** ausgegraut, z. B. für Funktionen, die noch kommen */
  disabled?: boolean;
  /** kleine Zusatzzeile, z. B. „Kommt bald“ */
  hint?: string;
};
/** Kleiner Icon-Button hinter jedem Auswahlpunkt, z. B. ein Stift zum Bearbeiten */
export type MenuItemAction<T extends string> = {
  icon: Icon;
  label: (item: MenuItem<T>) => string;
  onSelect: (value: T) => void;
};

/**
 * Kleines Ausklappmenü: Auswahl (z. B. Kalenderansicht, Markt) mit optionalen Befehlen
 * darunter, oder nur Befehle (z. B. das Plus bei Essen).
 * Der Auslöser wird von außen gestaltet, das Menü schließt bei Klick daneben und mit Escape.
 */
export function Menu<T extends string>({
  label,
  trigger,
  triggerClassName,
  items = [],
  value,
  onSelect,
  actions = [],
  itemAction,
  align = 'end',
}: {
  label: string;
  trigger: ReactNode;
  triggerClassName: string;
  items?: MenuItem<T>[];
  value?: T;
  onSelect?: (value: T) => void;
  actions?: MenuAction[];
  itemAction?: MenuItemAction<T>;
  align?: 'start' | 'end';
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const id = useId();

  useEffect(() => {
    if (!open) return;
    const close = (event: Event) => {
      if (event instanceof KeyboardEvent && event.key !== 'Escape') return;
      if (event instanceof PointerEvent && ref.current?.contains(event.target as Node)) return;
      setOpen(false);
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);

  return (
    <div className="menu" ref={ref}>
      <button
        type="button"
        className={triggerClassName}
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
      >
        {trigger}
      </button>
      {open && (
        <ul className={`list-group menu-list ${align}`} role="menu" id={id}>
          {items.map((item) => (
            <li key={item.value} role="none">
              <ListRow
                role="menuitemradio"
                aria-checked={item.value === value}
                className={item.value === value ? 'selected' : undefined}
                icon={item.icon}
                label={item.label}
                value={
                  item.value === value && (
                    <CheckIcon className="icon-sm list-row-check" weight="bold" aria-hidden />
                  )
                }
                chevron={false}
                onClick={() => {
                  setOpen(false);
                  onSelect?.(item.value);
                }}
                actions={
                  itemAction && (
                    <button
                      type="button"
                      role="menuitem"
                      className="icon-button compact"
                      aria-label={itemAction.label(item)}
                      onClick={() => {
                        setOpen(false);
                        itemAction.onSelect(item.value);
                      }}
                    >
                      <itemAction.icon className="icon-sm" aria-hidden />
                    </button>
                  )
                }
              />
            </li>
          ))}
          {actions.map(({ label: actionLabel, icon, onSelect: run, disabled, hint }) => (
            <li key={actionLabel} role="none">
              <ListRow
                role="menuitem"
                icon={icon}
                label={actionLabel}
                detail={hint}
                chevron={false}
                disabled={disabled}
                onClick={() => {
                  setOpen(false);
                  run();
                }}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
