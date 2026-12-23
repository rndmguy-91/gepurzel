import type { FormEvent, KeyboardEvent, PointerEvent, ReactNode, RefObject } from 'react';
import { ArrowUpIcon, XIcon } from '@phosphor-icons/react';

/** Tippen auf Knöpfe der Leiste lässt die Tastatur offen (Fokus bleibt im Feld) */
export const keepFocus = (event: PointerEvent) => event.preventDefault();

/**
 * Eingabe fest unten über der Tab-Leiste, im Stil der KI-Eingabe (Einkaufsliste, Aufgaben):
 * tippen, Enter oder Pfeil, weitertippen – die Tastatur bleibt offen. Bei offener Tastatur
 * sitzt die Leiste direkt darüber. Darüber kann ein Bereich mit Vorschlägen stehen (`panel`).
 * Die Seite braucht unten Platz dafür: Klasse `has-composer`.
 * `inline`: dieselbe Leiste an Ort und Stelle, z. B. in einem Formular (Aufgaben im Termin);
 * dort ohne eigenes <form>, Enter speichert dann nur die Eingabe, nicht das Formular.
 */
export function Composer({
  value,
  onChange,
  onSubmit,
  placeholder,
  label,
  canSubmit = value.trim().length > 0,
  inputRef,
  panel,
  inline = false,
}: {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  placeholder: string;
  label: string;
  canSubmit?: boolean;
  inputRef?: RefObject<HTMLInputElement | null>;
  panel?: ReactNode;
  inline?: boolean;
}) {
  function submit(event: FormEvent | KeyboardEvent) {
    event.preventDefault();
    event.stopPropagation();
    if (canSubmit) onSubmit();
  }

  const field = (
    <>
      <input
        ref={inputRef}
        type="text"
        className="input-bar-text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={label}
        enterKeyHint="enter"
        autoComplete="off"
        autoCapitalize="sentences"
        onKeyDown={inline ? (e) => e.key === 'Enter' && submit(e) : undefined}
      />
      {value && (
        <button
          type="button"
          className="icon-button compact"
          aria-label="Eingabe leeren"
          onPointerDown={keepFocus}
          onClick={() => onChange('')}
        >
          <XIcon className="icon-sm" aria-hidden />
        </button>
      )}
      <button
        type={inline ? 'button' : 'submit'}
        className="icon-button compact primary"
        aria-label="Hinzufügen"
        disabled={!canSubmit}
        onPointerDown={keepFocus}
        onClick={inline ? submit : undefined}
      >
        <ArrowUpIcon className="icon-sm" weight="bold" aria-hidden />
      </button>
    </>
  );

  if (inline) return <div className="input-bar">{field}</div>;
  return (
    <div className="composer">
      {panel && <div className="card composer-panel">{panel}</div>}
      <form className="input-bar floating" autoComplete="off" onSubmit={submit}>
        {field}
      </form>
    </div>
  );
}
