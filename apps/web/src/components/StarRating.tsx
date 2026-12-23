import { StarIcon } from '@phosphor-icons/react';
import { formatStars, MAX_STARS } from '@gepurzel/shared';

/** Eigene Bewertung antippen; derselbe Stern noch einmal nimmt sie zurück */
export function StarRating({
  value,
  onChange,
}: {
  value: number | null;
  onChange: (stars: number | null) => void;
}) {
  return (
    <div className="star-rating" role="group" aria-label="Deine Bewertung">
      {Array.from({ length: MAX_STARS }, (_, i) => i + 1).map((stars) => (
        <button
          key={stars}
          type="button"
          aria-label={stars === 1 ? '1 Stern' : `${stars} Sterne`}
          aria-pressed={stars === value}
          onClick={() => onChange(stars === value ? null : stars)}
        >
          <StarIcon
            className="icon-md"
            weight={stars <= (value ?? 0) ? 'fill' : 'regular'}
            aria-hidden
          />
        </button>
      ))}
    </div>
  );
}

/** Durchschnitt klein mit Stern, z. B. in der Rezeptliste */
export function StarValue({ stars }: { stars: number }) {
  return (
    <span className="star-value">
      <StarIcon className="icon-xs" weight="fill" aria-hidden />
      <span aria-label={`${formatStars(stars)} von ${MAX_STARS} Sternen`}>
        {formatStars(stars)}
      </span>
    </span>
  );
}
