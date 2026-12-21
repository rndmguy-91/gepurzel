import { flushSync } from 'react-dom';

/** Art des Übergangs: bestimmt die Animation in styles.css (html[data-transition=…]). */
export type TransitionKind = 'zoom-in' | 'zoom-out' | 'next' | 'prev' | 'fade';

type StartViewTransition = (update: () => void) => { finished: Promise<void> };

/**
 * Führt eine Zustandsänderung animiert aus (View Transitions API, Safari ab iOS 18).
 * Der Browser fotografiert den alten Zustand, React rendert den neuen synchron, dann
 * blendet CSS zwischen beiden über. Ohne Unterstützung oder bei „Bewegung reduzieren“
 * passiert die Änderung einfach sofort.
 *
 * `origin` ist der Punkt (z. B. zwischen den Fingern), von dem aus gezoomt wird.
 */
export function withTransition(
  kind: TransitionKind,
  update: () => void,
  origin?: { x: number; y: number },
): void {
  const start = (document as Document & { startViewTransition?: StartViewTransition })
    .startViewTransition;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!start || reduceMotion) {
    update();
    return;
  }
  const root = document.documentElement;
  root.dataset['transition'] = kind;
  root.style.setProperty(
    '--transition-origin',
    origin ? `${Math.round(origin.x)}px ${Math.round(origin.y)}px` : '50% 40%',
  );
  const transition = start.call(document, () => flushSync(update));
  void transition.finished.finally(() => {
    delete root.dataset['transition'];
  });
}
