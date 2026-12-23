import { useEffect, useRef, type RefObject } from 'react';

type Point = { x: number; y: number };

/** Ab welchem Verhältnis zweier Finger eine Zoomstufe wechselt. */
const PINCH_IN = 1.3;
const PINCH_OUT = 0.75;
/** Strg + Mausrad / Trackpad-Pinch am Rechner */
const WHEEL_THRESHOLD = 60;

const distance = (a: Touch, b: Touch) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
const middle = (a: Touch, b: Touch): Point => ({
  x: (a.clientX + b.clientX) / 2,
  y: (a.clientY + b.clientY) / 2,
});

/**
 * Pinch-Geste: zwei Finger auseinander = hineinzoomen, zusammen = herauszoomen.
 * Pro Geste höchstens ein Wechsel. Am Rechner: Strg + Mausrad bzw. Trackpad-Pinch.
 *
 * Solange die Seite offen ist, wird der Browser-Zoom auf der ganzen Seite unterdrückt
 * (nicht nur im Kalenderbereich). Sonst vergrößert Safari die Seite, sobald ein Finger
 * z. B. auf der Kopfzeile liegt – danach stimmen Layout und Scrollposition nicht mehr.
 *
 * Wichtig: Wechselt die Ansicht mitten in der Geste, ist das berührte Element danach
 * nicht mehr im Dokument. Safari schickt die weiteren Fingerbewegungen trotzdem an genau
 * dieses Element – und von dort kommen sie nicht mehr beim Dokument an. Deshalb sitzt die
 * Sperre zusätzlich direkt am berührten Element. Ist die Seite trotzdem vergrößert, wird
 * sie nach der Geste zurückgesetzt.
 */
export function usePinch(
  ref: RefObject<HTMLElement | null>,
  handlers: { onZoomIn: (at: Point) => void; onZoomOut: (at: Point) => void },
): void {
  const latest = useRef(handlers);
  useEffect(() => {
    latest.current = handlers;
  });

  useEffect(() => {
    const root = document.documentElement;
    root.classList.add('lock-page-zoom');
    let startDistance = 0;
    let center: Point = { x: 0, y: 0 };
    let fired = false;
    let wheel = 0;
    let wheelTimer: ReturnType<typeof setTimeout> | undefined;
    let wheelLocked = false;

    const inside = (target: EventTarget | null) =>
      target instanceof Node && Boolean(ref.current?.contains(target));

    // Sperre direkt an den berührten Elementen (siehe oben), bis alle Finger weg sind
    const guarded = new Set<EventTarget>();
    const blockMultiTouch = (e: Event) => {
      if (!(e instanceof TouchEvent) || e.touches.length > 1) e.preventDefault();
    };
    const guard = (target: EventTarget | null) => {
      if (!target || guarded.has(target)) return;
      guarded.add(target);
      target.addEventListener('touchmove', blockMultiTouch, { passive: false });
      target.addEventListener('gesturechange', blockMultiTouch, { passive: false });
    };
    const releaseGuards = () => {
      for (const target of guarded) {
        target.removeEventListener('touchmove', blockMultiTouch);
        target.removeEventListener('gesturechange', blockMultiTouch);
      }
      guarded.clear();
    };

    const onTouchStart = (e: TouchEvent) => {
      for (const touch of Array.from(e.touches)) guard(touch.target);
      if (e.touches.length === 2) {
        startDistance = distance(e.touches[0]!, e.touches[1]!);
        center = middle(e.touches[0]!, e.touches[1]!);
        fired = false;
      }
    };
    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length < 2) return;
      // Mehr als ein Finger: niemals die Seite zoomen lassen
      e.preventDefault();
      if (fired || !startDistance || e.touches.length !== 2) return;
      const ratio = distance(e.touches[0]!, e.touches[1]!) / startDistance;
      if (ratio > PINCH_IN) {
        fired = true;
        latest.current.onZoomIn(center);
      } else if (ratio < PINCH_OUT) {
        fired = true;
        latest.current.onZoomOut(center);
      }
    };
    const onTouchEnd = (e: TouchEvent) => {
      if (e.touches.length < 2) startDistance = 0;
      if (e.touches.length === 0) {
        releaseGuards();
        resetPageZoom();
      }
    };
    // Safari: eigene Gesten-Events, sonst zoomt die ganze Seite
    const preventGesture = (e: Event) => e.preventDefault();
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      if (wheelLocked || !inside(e.target)) return;
      wheel += e.deltaY;
      clearTimeout(wheelTimer);
      wheelTimer = setTimeout(() => (wheel = 0), 300);
      if (Math.abs(wheel) < WHEEL_THRESHOLD) return;
      const at = { x: e.clientX, y: e.clientY };
      if (wheel < 0) latest.current.onZoomIn(at);
      else latest.current.onZoomOut(at);
      wheel = 0;
      // kurze Sperre, damit eine Bewegung nicht mehrere Stufen springt
      wheelLocked = true;
      setTimeout(() => (wheelLocked = false), 500);
    };

    const options = { passive: false } as const;
    document.addEventListener('touchstart', onTouchStart, { passive: false, capture: true });
    document.addEventListener('touchmove', onTouchMove, options);
    document.addEventListener('touchend', onTouchEnd, options);
    document.addEventListener('touchcancel', onTouchEnd, options);
    document.addEventListener('gesturestart', preventGesture, options);
    document.addEventListener('gesturechange', preventGesture, options);
    document.addEventListener('gestureend', preventGesture, options);
    document.addEventListener('wheel', onWheel, options);
    return () => {
      root.classList.remove('lock-page-zoom');
      document.removeEventListener('touchstart', onTouchStart, { capture: true });
      releaseGuards();
      document.removeEventListener('touchmove', onTouchMove);
      document.removeEventListener('touchend', onTouchEnd);
      document.removeEventListener('touchcancel', onTouchEnd);
      document.removeEventListener('gesturestart', preventGesture);
      document.removeEventListener('gesturechange', preventGesture);
      document.removeEventListener('gestureend', preventGesture);
      document.removeEventListener('wheel', onWheel);
      clearTimeout(wheelTimer);
    };
  }, [ref]);
}

/**
 * Setzt einen Browser-Zoom zurück, falls Safari die Seite doch vergrößert hat:
 * kurz maximum-scale=1 im Viewport-Tag erzwingt die normale Größe, danach wieder frei.
 */
function resetPageZoom(): void {
  const scale = window.visualViewport?.scale ?? 1;
  if (scale <= 1.01) return;
  const meta = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
  if (!meta) return;
  const original = meta.content;
  meta.content = `${original}, maximum-scale=1`;
  setTimeout(() => (meta.content = original), 300);
}

/** Wischen nach links/rechts mit einem Finger (z. B. nächster/vorheriger Tag). */
export function useSwipe(
  ref: RefObject<HTMLElement | null>,
  handlers: { onLeft: () => void; onRight: () => void },
): void {
  const latest = useRef(handlers);
  useEffect(() => {
    latest.current = handlers;
  });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let start: (Point & { t: number }) | null = null;

    const onStart = (e: TouchEvent) => {
      // Ein Sheet darüber gehört nicht zur Seite, auch wenn er in ihr eingehängt ist
      const other = (e.target as Element).closest('dialog') !== el.closest('dialog');
      start =
        e.touches.length === 1 && !other
          ? { x: e.touches[0]!.clientX, y: e.touches[0]!.clientY, t: Date.now() }
          : null;
    };
    const onEnd = (e: TouchEvent) => {
      const touch = e.changedTouches[0];
      if (!start || !touch || e.touches.length > 0) return;
      const dx = touch.clientX - start.x;
      const dy = touch.clientY - start.y;
      const fast = Date.now() - start.t < 700;
      start = null;
      if (!fast || Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
      if (dx < 0) latest.current.onLeft();
      else latest.current.onRight();
    };
    // Ein zweiter Finger macht daraus eine Pinch-Geste, kein Wischen
    const onMove = (e: TouchEvent) => {
      if (e.touches.length > 1) start = null;
    };

    el.addEventListener('touchstart', onStart, { passive: true });
    el.addEventListener('touchmove', onMove, { passive: true });
    el.addEventListener('touchend', onEnd, { passive: true });
    return () => {
      el.removeEventListener('touchstart', onStart);
      el.removeEventListener('touchmove', onMove);
      el.removeEventListener('touchend', onEnd);
    };
  }, [ref]);
}
