import { createElement, type CSSProperties } from 'react';
import { articleIcon, symbolIcon } from './articleIcons';

/** Pfad der ausgelieferten Food-Icons samt Paketversion, siehe vite.food-icons.ts */
declare const __FOOD_ICON_BASE__: string;

/**
 * Symbol eines Einkaufsartikels: selbst gewähltes oder Food-Icon aus dem Katalog, sonst Phosphor-Icon, sonst der
 * Anfangsbuchstabe. Das Food-Icon ist eine Maske und nimmt dadurch die Textfarbe an.
 * `large` für Kacheln: Phosphor dann dünner, damit beide Sammlungen gleich kräftig wirken.
 */
export function ArticleIcon({
  name,
  icon,
  large = false,
}: {
  name: string;
  icon: string | null;
  large?: boolean;
}) {
  const symbol = symbolIcon(icon);
  if (icon && !symbol) {
    const url = `url("${__FOOD_ICON_BASE__}${icon}.svg")`;
    return <span className="food-icon" style={{ '--food-icon': url } as CSSProperties} />;
  }
  // createElement statt <Icon />: das Icon ist eine feste Komponente aus Phosphor, die nur
  // nachgeschlagen wird (die Lint-Regel würde sonst eine „neu erzeugte“ Komponente vermuten)
  const fallback = symbol ?? articleIcon(name);
  return fallback
    ? createElement(fallback, { weight: large ? 'thin' : 'light' })
    : name.charAt(0).toUpperCase();
}

/** Das Symbol im Kreis der Kategorienfarbe (Listenansicht, Vorschläge). */
export function ArticleBadge(props: { name: string; icon: string | null }) {
  return (
    <span className="article-badge" aria-hidden>
      <ArticleIcon {...props} />
    </span>
  );
}
