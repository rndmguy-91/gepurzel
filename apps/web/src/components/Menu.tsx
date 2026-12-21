import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { CheckIcon, type Icon } from '@phosphor-icons/react';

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
        <ul className={`menu-list ${align}`} role="menu" id={id}>
          {items.map((item) => {
            const { value: itemValue, label: itemLabel, icon: ItemIcon } = item;
            return (
              <li key={itemValue} role="none" className={itemAction ? 'menu-row' : undefined}>
                <button
                  type="button"
                  role="menuitemradio"
                  aria-checked={itemValue === value}
                  className="menu-item"
                  onClick={() => {
                    setOpen(false);
                    onSelect?.(itemValue);
                  }}
                >
                  {ItemIcon && <ItemIcon className="icon-md" aria-hidden />}
                  <span>{itemLabel}</span>
                  {itemValue === value && <CheckIcon className="icon-sm menu-check" aria-hidden />}
                </button>
                {itemAction && (
                  <button
                    type="button"
                    role="menuitem"
                    className="menu-item-action"
                    aria-label={itemAction.label(item)}
                    onClick={() => {
                      setOpen(false);
                      itemAction.onSelect(itemValue);
                    }}
                  >
                    <itemAction.icon className="icon-md" aria-hidden />
                  </button>
                )}
              </li>
            );
          })}
          {items.length > 0 && actions.length > 0 && (
            <li role="separator" className="menu-separator" />
          )}
          {actions.map(
            ({ label: actionLabel, icon: ActionIcon, onSelect: run, disabled, hint }) => (
              <li key={actionLabel} role="none">
                <button
                  type="button"
                  role="menuitem"
                  className="menu-item"
                  disabled={disabled}
                  onClick={() => {
                    setOpen(false);
                    run();
                  }}
                >
                  {ActionIcon && <ActionIcon className="icon-md" aria-hidden />}
                  <span className="menu-label">
                    {actionLabel}
                    {hint && <small className="menu-hint">{hint}</small>}
                  </span>
                </button>
              </li>
            ),
          )}
        </ul>
      )}
    </div>
  );
}
