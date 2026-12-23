import { useState, type ReactNode } from 'react';
import { CheckIcon } from '@phosphor-icons/react';
import { customQuantity, quantitySuggestions, type QuantityProfile } from '@gepurzel/shared';
import { keepFocus } from '../components/Composer';

/**
 * Mengenleiste über der Eingabe, für den gerade hinzugefügten Artikel: eine Zeile mit fertigen
 * Mengen („500 g“, „1 kg“) und rechts, immer sichtbar, ein Feld für eine andere. Was dort steht,
 * erscheint daneben als fertige Menge. Freiwillig: Weitertippen überspringt sie.
 */
export function QuantityPanel({
  name,
  profile,
  leading,
  onPick,
  onSkip,
}: {
  name: string;
  profile: QuantityProfile;
  /** ganz links in der Zeile, z. B. die Icon-Auswahl */
  leading?: ReactNode;
  onPick: (quantity: string) => void;
  onSkip: () => void;
}) {
  const [text, setText] = useState('');
  const custom = customQuantity(text, profile);

  return (
    <div className="composer-question" role="group" aria-label={`Menge für ${name}`}>
      <div className="quantity-head">
        <span>
          Menge für <strong>{name}</strong>
        </span>
        <button
          type="button"
          className="text-button quiet"
          onPointerDown={keepFocus}
          onClick={onSkip}
        >
          Ohne Menge
        </button>
      </div>
      <div className="chips scroll-row">
        {leading}
        {quantitySuggestions(profile).map((quantity) => (
          <button
            key={quantity}
            type="button"
            className="chip"
            onPointerDown={keepFocus}
            onClick={() => onPick(quantity)}
          >
            {quantity}
          </button>
        ))}
        <div className="quantity-own">
          <input
            className="chip-input"
            autoComplete="off"
            maxLength={40}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== 'Enter') return;
              e.preventDefault();
              if (custom) onPick(custom);
              else onSkip();
            }}
            placeholder="Andere"
            aria-label="Andere Menge, Zahl oder Text"
            enterKeyHint="done"
          />
          {custom && (
            <button
              type="button"
              className="chip selected"
              aria-label={`${custom} übernehmen`}
              onPointerDown={keepFocus}
              onClick={() => onPick(custom)}
            >
              <CheckIcon className="icon-sm" weight="bold" aria-hidden />
              <span>{custom}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
