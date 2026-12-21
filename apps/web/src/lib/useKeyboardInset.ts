import { useEffect } from 'react';

/**
 * Hält fest unten liegende Leisten (KI-Leiste, Einkaufseingabe) über der Bildschirmtastatur.
 * iOS verkleinert beim Öffnen der Tastatur nur den sichtbaren Bereich (visualViewport),
 * nicht die Seite – fixierte Elemente lägen sonst hinter der Tastatur. Setzt dafür
 * `--keyboard-inset` und die Klasse `keyboard-open` am <html>.
 */
export function useKeyboardInset(): void {
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const root = document.documentElement;
    const update = () => {
      const inset = Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop);
      // kleine Unterschiede (z. B. eingeblendete Adressleiste) sind keine Tastatur
      const open = inset > 80;
      root.style.setProperty('--keyboard-inset', `${open ? Math.round(inset) : 0}px`);
      root.classList.toggle('keyboard-open', open);
    };
    update();
    viewport.addEventListener('resize', update);
    viewport.addEventListener('scroll', update);
    return () => {
      viewport.removeEventListener('resize', update);
      viewport.removeEventListener('scroll', update);
      root.classList.remove('keyboard-open');
    };
  }, []);
}
