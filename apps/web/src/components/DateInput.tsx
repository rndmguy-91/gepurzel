import type { MouseEvent } from 'react';
import { localDateTime } from '@gepurzel/shared';

const format = new Intl.DateTimeFormat('de-DE', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

/**
 * Datum als Pille („23. Dez. 2026“). Den Text zeichnen wir selbst, damit er auf jedem Gerät
 * mittig sitzt; das echte Datumsfeld liegt unsichtbar darüber und öffnet die Auswahl.
 */
export function DateInput({
  label,
  value,
  min,
  empty = 'Kein Datum',
  onChange,
}: {
  label: string;
  /** YYYY-MM-DD, leer = kein Datum */
  value: string;
  min?: string;
  empty?: string;
  onChange: (value: string) => void;
}) {
  // Am PC öffnet sonst nur das (unsichtbare) Kalendersymbol die Auswahl
  function openPicker(e: MouseEvent<HTMLInputElement>) {
    if (window.matchMedia('(pointer: coarse)').matches) return;
    try {
      e.currentTarget.showPicker();
    } catch {
      // ohne showPicker lässt sich das Datum weiter tippen
    }
  }
  return (
    <span className={value ? 'date-input' : 'date-input empty'}>
      <span aria-hidden>{value ? format.format(localDateTime(value)) : empty}</span>
      <input
        type="date"
        aria-label={label}
        value={value}
        min={min}
        onClick={openPicker}
        onChange={(e) => onChange(e.target.value)}
      />
    </span>
  );
}
