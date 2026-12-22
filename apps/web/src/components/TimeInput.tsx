import {
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type FocusEvent,
  type KeyboardEvent,
} from 'react';

const pad = (n: number) => String(n).padStart(2, '0');
/**
 * Ziffern aus einer Eingabe. Die erste Ziffer nach dem Betreten eines Feldes beginnt immer
 * von vorn (`fresh`), unabhängig davon, ob der alte Inhalt markiert war: „00“ + 3 → „3“.
 * Danach wird angehängt; mehr als zwei Ziffern beginnen ebenfalls von vorn.
 */
function digitsOf(e: ChangeEvent<HTMLInputElement>, fresh: boolean): string {
  const typed = (e.nativeEvent as InputEvent).data ?? '';
  if (fresh && /^\d$/.test(typed)) return typed;
  const d = e.target.value.replace(/\D/g, '');
  return d.length > 2 ? d.slice(-1) : d;
}

type Parts = { h: string; m: string };

/** „HH:MM“ in Stunden und Minuten zerlegen, leer bleibt leer */
function split(value: string): Parts {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value);
  return match ? { h: pad(Number(match[1])), m: match[2]! } : { h: '', m: '' };
}

/**
 * Uhrzeit als zwei Zahlenfelder statt des iOS-Auswahlrads: erst die Stunden (zwei Ziffern),
 * dann springt der Cursor zu den Minuten, die mit „00“ vorbelegt sind. Schon nach den Stunden
 * gilt die Zeit (z. B. 15 → 15:00). Nach zwei Minutenziffern schließt sich die Tastatur.
 * Eine einzelne Stundenziffer ab 3 (bzw. Minutenziffer ab 6) reicht schon: 9 → 09.
 * Rücktaste im leeren Minutenfeld springt zurück zu den Stunden. Egal wohin man tippt
 * (auch auf die Minuten): die Eingabe beginnt immer bei den Stunden.
 * `value` und `onChange` als „HH:MM“; leer ('') = keine Uhrzeit.
 */
export function TimeInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const labelId = useId();
  const hours = useRef<HTMLInputElement>(null);
  const minutes = useRef<HTMLInputElement>(null);
  // Während der Eingabe zählt der Entwurf, sonst der Wert von außen
  const [draft, setDraftState] = useState<Parts | null>(null);
  // Derselbe Entwurf sofort lesbar (Schließen kommt noch im selben Tastendruck)
  const latest = useRef<Parts | null>(null);
  const setDraft = (next: Parts | null) => {
    latest.current = next;
    setDraftState(next);
  };
  const shown = draft ?? split(value);
  // Feld gerade betreten, noch nichts getippt: die nächste Ziffer ersetzt den Inhalt
  const fresh = useRef(false);

  /** Markieren nur als Hinweis, solange noch nichts getippt ist (nach dem Neuzeichnen) */
  const markSoon = (input: HTMLInputElement | null) =>
    requestAnimationFrame(() => {
      if (input && fresh.current && document.activeElement === input) input.select();
    });

  const commit = (h: string, m: string) => {
    if (h === '') return;
    onChange(`${pad(Math.min(Number(h), 23))}:${pad(Math.min(Number(m || '0'), 59))}`);
  };

  function onHours(e: ChangeEvent<HTMLInputElement>) {
    let h = digitsOf(e, fresh.current);
    fresh.current = false;
    if (h.length === 1 && Number(h) > 2) h = `0${h}`;
    const m = shown.m || '00';
    if (h.length === 2) {
      h = pad(Math.min(Number(h), 23));
      setDraft({ h, m });
      commit(h, m);
      fresh.current = true;
      minutes.current?.focus();
      markSoon(minutes.current);
      return;
    }
    setDraft({ h, m: shown.m });
  }

  function onMinutes(e: ChangeEvent<HTMLInputElement>) {
    let m = digitsOf(e, fresh.current);
    fresh.current = false;
    if (m.length === 1 && Number(m) > 5) m = `0${m}`;
    setDraft({ h: shown.h, m });
    if (m.length === 2) {
      m = pad(Math.min(Number(m), 59));
      commit(shown.h, m);
      // fertig: Tastatur zu
      minutes.current?.blur();
    }
  }

  function onMinutesKey(e: KeyboardEvent<HTMLInputElement>) {
    if (
      e.key === 'Backspace' &&
      minutes.current?.selectionStart === 0 &&
      minutes.current.selectionEnd === 0
    ) {
      e.preventDefault();
      fresh.current = true;
      hours.current?.focus();
      markSoon(hours.current);
    }
  }

  // Verlässt der Fokus beide Felder: Eingabe abschließen (Stunden ohne Minuten = volle Stunde)
  function onBlur(e: FocusEvent<HTMLDivElement>) {
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
    const last = latest.current;
    if (last) {
      if (last.h === '') onChange('');
      else commit(last.h, last.m);
    }
    setDraft(null);
  }

  const select = (e: FocusEvent<HTMLInputElement>) => {
    if (!draft) setDraft(shown);
    fresh.current = true;
    markSoon(e.currentTarget);
  };

  const common = {
    type: 'text',
    inputMode: 'numeric',
    pattern: '[0-9]*',
    autoComplete: 'off',
    onFocus: select,
    // iOS hebt die Auswahl beim Antippen sonst wieder auf
    onMouseUp: (e: React.MouseEvent<HTMLInputElement>) => e.preventDefault(),
    onKeyDown: (e: KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        e.currentTarget.blur();
      }
    },
  } as const;

  return (
    <div className="field">
      <span id={labelId}>{label}</span>
      <div
        className="time-input"
        role="group"
        aria-labelledby={labelId}
        onBlur={onBlur}
        onClick={(e) => {
          // Tipp neben die Ziffern: zu den Stunden
          if (e.target === e.currentTarget) hours.current?.focus();
        }}
      >
        <input
          {...common}
          ref={hours}
          aria-label={`${label}, Stunden`}
          placeholder="--"
          value={shown.h}
          onChange={onHours}
        />
        <span aria-hidden>:</span>
        <input
          {...common}
          ref={minutes}
          aria-label={`${label}, Minuten`}
          onFocus={(e) => {
            // von außen angetippt: immer bei den Stunden anfangen
            if (e.relatedTarget !== hours.current) {
              hours.current?.focus();
              return;
            }
            select(e);
          }}
          placeholder="--"
          value={shown.m}
          onChange={onMinutes}
          onKeyDown={(e) => {
            common.onKeyDown(e);
            onMinutesKey(e);
          }}
        />
      </div>
    </div>
  );
}
