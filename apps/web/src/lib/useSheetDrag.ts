import { useEffect, useRef, type RefObject } from 'react';

/** So weit muss der Sheet nach unten gezogen werden, damit er sich schließt */
const CLOSE_DISTANCE = 120;
/** … oder so schnell (px/ms) nach unten gewischt */
const CLOSE_VELOCITY = 0.6;
const SPRING_MS = 200;

/** Liegt zwischen Ziel und Sheet ein Bereich, der noch nach oben scrollen kann? */
function scrolledInside(target: EventTarget | null, sheet: HTMLElement): boolean {
  let el = target instanceof Element ? target : null;
  while (el && el !== sheet.parentElement) {
    if (el instanceof HTMLElement && el.scrollTop > 1) {
      const style = getComputedStyle(el);
      if (/(auto|scroll)/.test(style.overflowY) || el === sheet) return true;
    }
    if (el === sheet) break;
    el = el.parentElement;
  }
  return false;
}

/**
 * Sheet mit dem Daumen nach unten wegwischen. Greift nur, wenn der Inhalt ganz oben steht:
 * erst scrollt man nach oben, ein weiterer Zug nach unten schließt dann. Kurze Züge federn
 * zurück. Eingabefelder und waagerechte Gesten bleiben unberührt.
 */
export function useSheetDrag(
  ref: RefObject<HTMLElement | null>,
  open: boolean,
  onClose: () => void,
): void {
  // Aktuelles onClose, ohne die Gesten bei jedem Rendern neu zu binden (mitten im Zug)
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const sheet = ref.current;
    if (!sheet || !open) return;
    let startY = 0;
    let startX = 0;
    let startTime = 0;
    let dy = 0;
    let tracking = false;
    let dragging = false;

    const reset = (animate: boolean) => {
      sheet.style.transition = animate ? `transform ${SPRING_MS}ms ease-out` : '';
      sheet.style.transform = '';
    };

    const onStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      const target = e.target as Element | null;
      // Ein darüber geöffneter Sheet hat seine eigene Geste
      if (target?.closest('dialog') !== sheet) return;
      if (target?.closest('input, textarea, select, [contenteditable="true"]')) return;
      if (scrolledInside(target, sheet)) return;
      tracking = true;
      dragging = false;
      dy = 0;
      startY = e.touches[0]!.clientY;
      startX = e.touches[0]!.clientX;
      startTime = performance.now();
      sheet.style.transition = '';
    };

    const onMove = (e: TouchEvent) => {
      if (!tracking) return;
      const touch = e.touches[0]!;
      const moveY = touch.clientY - startY;
      const moveX = touch.clientX - startX;
      if (!dragging) {
        // Nach oben oder seitlich: normales Scrollen bzw. andere Geste
        if (moveY <= 0 || Math.abs(moveX) > Math.abs(moveY)) {
          if (Math.abs(moveY) > 8 || Math.abs(moveX) > 8) tracking = false;
          return;
        }
        // Von Anfang an abfangen: sonst federt iOS zusätzlich den Inhalt
        if (e.cancelable) e.preventDefault();
        if (moveY < 8) return;
        dragging = true;
      }
      e.preventDefault();
      dy = Math.max(0, moveY);
      sheet.style.transform = `translateY(${dy}px)`;
    };

    const onEnd = () => {
      if (!tracking) return;
      tracking = false;
      if (!dragging) return;
      dragging = false;
      const velocity = dy / Math.max(1, performance.now() - startTime);
      if (dy > CLOSE_DISTANCE || velocity > CLOSE_VELOCITY) {
        // Der Sheet gleitet von hier aus weiter hinaus (components/Sheet)
        close.current();
        // Schließen abgelehnt: zurückfedern
        requestAnimationFrame(() => {
          if (sheet.isConnected && !sheet.hasAttribute('data-closing')) reset(true);
        });
      } else {
        reset(true);
      }
    };

    sheet.addEventListener('touchstart', onStart, { passive: true });
    sheet.addEventListener('touchmove', onMove, { passive: false });
    sheet.addEventListener('touchend', onEnd);
    sheet.addEventListener('touchcancel', onEnd);
    return () => {
      sheet.removeEventListener('touchstart', onStart);
      sheet.removeEventListener('touchmove', onMove);
      sheet.removeEventListener('touchend', onEnd);
      sheet.removeEventListener('touchcancel', onEnd);
    };
  }, [ref, open]);
}
