import type { AriaAttributes, AriaRole, ReactNode, Ref } from 'react';
import { CaretRightIcon, CheckIcon, type Icon } from '@phosphor-icons/react';
import { Link } from 'react-router';

/**
 * Die gemeinsame Grundlage aller Listen der App (docs/DESIGN.md): eine weiße Gruppe mit
 * Zeilen aus vorne (Icon, Häkchen, Avatar …), Text und hinten (Wert, Personen, Pfeil …).
 * Aufgaben, Termine, Artikel, Einstellungen, Auswahlen, Menüs und Formulare bauen darauf auf.
 */

/** Weiße, abgerundete Gruppe. Als `ul`/`ol` stehen die Zeilen jeweils in einem `li`. */
export function ListGroup({
  as: Tag = 'div',
  even = false,
  className,
  children,
  ref,
  ...aria
}: {
  as?: 'div' | 'ul' | 'ol';
  /** Zeilen mit und ohne Icon gemischt: Trennlinien trotzdem alle gleich lang */
  even?: boolean;
  className?: string;
  children: ReactNode;
  ref?: Ref<HTMLElement>;
  role?: AriaRole;
} & AriaAttributes) {
  return (
    <Tag
      ref={ref as Ref<HTMLDivElement & HTMLUListElement & HTMLOListElement>}
      className={['list-group', even && 'even', className].filter(Boolean).join(' ')}
      {...aria}
    >
      {children}
    </Tag>
  );
}

/** Gruppe mit kleiner grauer Überschrift, für Sheets und Formulare */
export function FormGroup({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <div className="form-group">
      <span className="group-label">{label}</span>
      {children}
    </div>
  );
}

type RowProps = {
  icon?: Icon;
  /** Statt des Icons: Häkchen, Avatar, Kalenderkachel … Die Breite bestimmt die Trennlinie. */
  leading?: ReactNode;
  leadingSize?: 'check' | 'avatar' | 'badge' | 'tile' | 'meal' | 'dot';
  /** Eigene Zeile über allem, z. B. die Uhrzeit im Tagesablauf */
  overline?: ReactNode;
  label: ReactNode;
  /** Zweite, dezente Zeile unter der Bezeichnung */
  detail?: ReactNode;
  /** Rechts: aktueller Wert, Menge, Personen */
  value?: ReactNode;
  /** Rechts daneben, selbst bedienbar (Knopf, Menü). Der Rest der Zeile bleibt antippbar. */
  actions?: ReactNode;
  to?: string;
  onClick?: () => void;
  /** Pfeil rechts; Standard: bei allem, was etwas öffnet und keine eigenen Aktionen hat */
  chevron?: boolean;
  done?: boolean;
  disabled?: boolean;
  /** Für Varianten dieser Datei und seltene Zusätze (z. B. `running`) */
  className?: string;
  role?: AriaRole;
  'data-category'?: string;
} & AriaAttributes;

/**
 * Zeile einer Gruppe. Mit `to` oder `onClick` ist die ganze Zeile antippbar; stehen darin
 * weitere Bedienelemente (Häkchen, `actions`), liegt der Knopf dafür unter ihnen, damit nichts
 * ineinander verschachtelt ist.
 */
export function ListRow({
  icon: RowIcon,
  leading,
  leadingSize,
  overline,
  label,
  detail,
  value,
  actions,
  to,
  onClick,
  chevron,
  done = false,
  disabled = false,
  className,
  'data-category': category,
  ...aria
}: RowProps) {
  const opens = to !== undefined || onClick !== undefined;
  const split = opens && (actions !== undefined || leadingSize === 'check');
  const rowClass = [
    'list-row',
    overline && 'with-overline',
    done && 'done',
    disabled && 'disabled',
    className,
  ]
    .filter(Boolean)
    .join(' ');
  const rowData = {
    'data-leading': leading ? leadingSize : RowIcon ? 'icon' : undefined,
    'data-category': category,
  };
  const text = (
    <>
      <span className="list-row-label">{label}</span>
      {detail && <small className="list-row-detail">{detail}</small>}
    </>
  );
  const before = (
    <>
      {overline && <span className="list-row-overline">{overline}</span>}
      {leading ?? (RowIcon && <RowIcon className="icon-md list-row-icon" aria-hidden />)}
    </>
  );
  const after = (
    <>
      {value && <span className="list-row-value">{value}</span>}
      {(chevron ?? (opens && !split)) && (
        <CaretRightIcon className="icon-xs list-row-chevron" weight="bold" aria-hidden />
      )}
      {actions}
    </>
  );

  if (split) {
    return (
      <div className={rowClass} {...rowData}>
        {before}
        {to !== undefined ? (
          <Link to={to} className="list-row-text list-row-main" {...aria}>
            {text}
          </Link>
        ) : (
          <button
            type="button"
            className="list-row-text list-row-main"
            disabled={disabled}
            onClick={onClick}
            {...aria}
          >
            {text}
          </button>
        )}
        {after}
      </div>
    );
  }
  const content = (
    <>
      {before}
      <span className="list-row-text">{text}</span>
      {after}
    </>
  );
  if (to !== undefined) {
    return (
      <Link to={to} className={rowClass} {...rowData} {...aria}>
        {content}
      </Link>
    );
  }
  if (onClick) {
    return (
      <button
        type="button"
        className={rowClass}
        disabled={disabled}
        onClick={onClick}
        {...rowData}
        {...aria}
      >
        {content}
      </button>
    );
  }
  return (
    <div className={rowClass} {...rowData} {...aria}>
      {content}
    </div>
  );
}

/** Zeile mit Schalter rechts, z. B. „Als Aufgabe“ */
export function SwitchRow({
  icon: RowIcon,
  leading,
  leadingSize,
  label,
  detail,
  checked,
  disabled,
  switchLabel,
  onChange,
}: {
  icon?: Icon;
  leading?: ReactNode;
  leadingSize?: RowProps['leadingSize'];
  label: ReactNode;
  detail?: ReactNode;
  checked: boolean;
  disabled?: boolean;
  /** Beschriftung nur für Screenreader, wenn `label` allein nicht reicht */
  switchLabel?: string;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="list-row" data-leading={leading ? leadingSize : RowIcon ? 'icon' : undefined}>
      {leading ?? (RowIcon && <RowIcon className="icon-md list-row-icon" aria-hidden />)}
      <span className="list-row-text">
        <span className="list-row-label">{label}</span>
        {detail && <small className="list-row-detail">{detail}</small>}
      </span>
      <input
        type="checkbox"
        role="switch"
        className="switch"
        aria-label={switchLabel}
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
      />
    </label>
  );
}

/** Auswahlzeile: ein Haken rechts zeigt, was gewählt ist */
export function OptionRow({
  label,
  detail,
  leading,
  leadingSize,
  selected,
  multiple = false,
  onClick,
}: {
  label: string;
  detail?: ReactNode;
  /** z. B. Avatar */
  leading?: ReactNode;
  leadingSize?: RowProps['leadingSize'];
  selected: boolean;
  /** Mehrere wählbar */
  multiple?: boolean;
  onClick: () => void;
}) {
  return (
    <ListRow
      role={multiple ? 'checkbox' : 'radio'}
      aria-checked={selected}
      leading={leading}
      leadingSize={leadingSize}
      label={label}
      detail={detail}
      chevron={false}
      value={selected && <CheckIcon className="icon-sm list-row-check" weight="bold" aria-hidden />}
      onClick={onClick}
    />
  );
}

/** Aktion als Zeile, z. B. „Termin hinzufügen“, „Abmelden“ oder „Löschen“ */
export function ActionRow({
  icon,
  children,
  danger = false,
  quiet = false,
  centered = false,
  disabled,
  onClick,
}: {
  icon?: Icon;
  children: ReactNode;
  danger?: boolean;
  /** Zurückhaltend statt in der Primärfarbe (zweite Wahl neben einer Hauptaktion) */
  quiet?: boolean;
  /** Mittig, z. B. „Löschen“ ganz unten */
  centered?: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <ListRow
      className={['action', danger && 'danger', quiet && 'quiet', centered && 'centered']
        .filter(Boolean)
        .join(' ')}
      icon={icon}
      label={children}
      chevron={false}
      disabled={disabled}
      onClick={onClick}
    />
  );
}

/** Formularzeile: Bezeichnung links, Eingaben (Datum, Uhrzeit, Auswahl, Text) rechts */
export function FormRow({
  icon: RowIcon,
  label,
  as: Tag = 'div',
  children,
}: {
  icon?: Icon;
  label?: ReactNode;
  /** `label`, wenn genau ein Textfeld darin steht: ein Tipp auf die Zeile setzt den Cursor */
  as?: 'div' | 'label';
  children: ReactNode;
}) {
  return (
    <Tag className="list-row form-row" data-leading={RowIcon ? 'icon' : undefined}>
      {RowIcon && <RowIcon className="icon-md list-row-icon" aria-hidden />}
      {label && <span className="list-row-label">{label}</span>}
      <span className="form-row-values">{children}</span>
    </Tag>
  );
}
