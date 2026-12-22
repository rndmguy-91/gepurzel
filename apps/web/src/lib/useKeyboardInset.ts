import { useEffect } from 'react';

/** Unterschied, ab dem ein kleinerer Bereich als Tastatur gilt (nicht nur Adressleiste) */
const KEYBOARD_MIN = 80;

/**
 * Erkennt die Bildschirmtastatur und setzt die Klasse `keyboard-open` am <html>: dann ist die
 * Tab-Leiste ausgeblendet (wie in nativen Apps liegt sie unter der Tastatur) und die KI-Leiste
 * bzw. Eingabe sitzt direkt über der Tastatur.
 *
 * iOS verhält sich je nach Modus unterschiedlich:
 * - In Safari bleibt die Seite gleich groß, nur der sichtbare Bereich (visualViewport)
 *   schrumpft. Fixierte Leisten lägen hinter der Tastatur: `--keyboard-inset` hebt sie an.
 * - Als installierte App (Home-Bildschirm) schrumpft oft die ganze Seite. Fixierte Leisten
 *   wandern dann von selbst über die Tastatur – auch die Tab-Leiste. `--keyboard-inset`
 *   bleibt 0, erkannt wird die Tastatur an der kleineren Höhe gegenüber der vollen Höhe.
 */
export function useKeyboardInset(): void {
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const root = document.documentElement;
    // Volle Höhe je Breite (Hoch- und Querformat getrennt)
    const fullHeight = new Map<number, number>();

    const editableFocused = () => {
      const el = document.activeElement;
      return (
        el instanceof HTMLTextAreaElement ||
        (el instanceof HTMLElement && el.isContentEditable) ||
        (el instanceof HTMLInputElement &&
          !['checkbox', 'radio', 'button', 'submit', 'range', 'color', 'file'].includes(el.type))
      );
    };

    const update = () => {
      const width = window.innerWidth;
      const full = Math.max(fullHeight.get(width) ?? 0, window.innerHeight, viewport.height);
      fullHeight.set(width, full);
      // Tastatur über der Seite (Safari): Seite gleich groß, sichtbarer Bereich kleiner
      const overlay = Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop);
      // Seite selbst kleiner geworden (installierte App)
      const shrunk = full - window.innerHeight;
      const touch = navigator.maxTouchPoints > 0;
      const open = overlay > KEYBOARD_MIN || (touch && shrunk > KEYBOARD_MIN && editableFocused());
      root.style.setProperty(
        '--keyboard-inset',
        `${open && overlay > KEYBOARD_MIN ? Math.round(overlay) : 0}px`,
      );
      root.classList.toggle('keyboard-open', open);
    };

    // Nach dem Schließen der Tastatur meldet iOS die Größe teils verspätet
    const later = () => window.setTimeout(update, 250);
    update();
    viewport.addEventListener('resize', update);
    viewport.addEventListener('scroll', update);
    window.addEventListener('resize', update);
    document.addEventListener('focusin', update);
    document.addEventListener('focusout', later);
    return () => {
      viewport.removeEventListener('resize', update);
      viewport.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
      document.removeEventListener('focusin', update);
      document.removeEventListener('focusout', later);
      root.classList.remove('keyboard-open');
    };
  }, []);
}
