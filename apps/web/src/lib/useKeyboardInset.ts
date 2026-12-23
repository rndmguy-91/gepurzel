import { useEffect } from 'react';

/** Unterschied, ab dem ein kleinerer Bereich als Tastatur gilt (nicht nur Adressleiste) */
const KEYBOARD_MIN = 80;

/**
 * Erkennt die Bildschirmtastatur und setzt die Klasse `keyboard-open` am <html>: dann ist die
 * schwebende Navigation (Tabs und KI-Button) ausgeblendet, wie in nativen Apps liegt sie unter
 * der Tastatur, und die Eingabe sitzt direkt über der Tastatur.
 *
 * iOS verhält sich je nach Modus unterschiedlich:
 * - In Safari bleibt die Seite gleich groß, nur der sichtbare Bereich (visualViewport)
 *   schrumpft. Fixierte Leisten lägen hinter der Tastatur: `--keyboard-inset` hebt sie an.
 * - Als installierte App (Home-Bildschirm) schrumpft oft die ganze Seite. Fixierte Leisten
 *   wandern dann von selbst über die Tastatur – auch die Tab-Leiste. `--keyboard-inset`
 *   bleibt 0, erkannt wird die Tastatur an der kleineren Höhe gegenüber der vollen Höhe.
 *
 * Weil beides je nach iOS-Version unterschiedlich (und teils fehlerhaft) gemeldet wird,
 * richten sich Leisten bei offener Tastatur nicht nach dem unteren Seitenrand, sondern
 * direkt nach dem sichtbaren Bereich: `--vv-top` und `--vv-bottom` (in Seitenkoordinaten,
 * wie `position: fixed`) und `--vv-height`. So liegt nichts hinter der Tastatur oder der
 * Formular-Leiste von iOS darüber.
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
      root.style.setProperty('--vv-top', `${Math.round(viewport.offsetTop)}px`);
      root.style.setProperty(
        '--vv-bottom',
        `${Math.round(viewport.offsetTop + viewport.height)}px`,
      );
      root.style.setProperty('--vv-height', `${Math.round(viewport.height)}px`);
      const opened = open && !root.classList.contains('keyboard-open');
      root.classList.toggle('keyboard-open', open);
      // Der Sheet wird für die Tastatur kleiner: das aktive Feld sichtbar halten
      if (opened) {
        requestAnimationFrame(() => {
          const el = document.activeElement;
          if (el?.closest('.sheet')) el.scrollIntoView({ block: 'nearest' });
        });
      }
    };

    // Beim Öffnen und Schließen der Tastatur meldet iOS die Größe teils verspätet und ohne
    // weiteres Ereignis: während und nach der Bewegung noch einmal messen
    let timers: number[] = [];
    const later = () => {
      timers.forEach((t) => window.clearTimeout(t));
      timers = [250, 600].map((ms) => window.setTimeout(update, ms));
    };
    const focused = () => {
      update();
      later();
    };
    update();
    viewport.addEventListener('resize', update);
    viewport.addEventListener('scroll', update);
    window.addEventListener('resize', update);
    document.addEventListener('focusin', focused);
    document.addEventListener('focusout', later);
    return () => {
      timers.forEach((t) => window.clearTimeout(t));
      viewport.removeEventListener('resize', update);
      viewport.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
      document.removeEventListener('focusin', focused);
      document.removeEventListener('focusout', later);
      root.classList.remove('keyboard-open');
    };
  }, []);
}
