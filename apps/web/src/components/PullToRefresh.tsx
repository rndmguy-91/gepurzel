import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { ArrowDownIcon, ArrowClockwiseIcon } from '@phosphor-icons/react';
import { useQueryClient } from '@tanstack/react-query';

/** Ab dieser Zugstrecke (nach Dämpfung) wird beim Loslassen aktualisiert */
const THRESHOLD = 64;
/** Weiter lässt sich der Kreis nicht ziehen */
const MAX_PULL = 96;
/** So lange dreht der Kreis mindestens, damit man das Aktualisieren sieht */
const MIN_SPIN_MS = 600;

/** Installierte App auf iPhone/iPad: die Seite federt selbst mit dem Finger (base.css) */
const nativeBounce = () =>
  CSS.supports('-webkit-touch-callout', 'none') &&
  window.matchMedia('(display-mode: standalone)').matches;

/** Hier zieht man nicht die Seite: Eingaben, Sheets, Leisten unten */
const IGNORE = 'dialog, input, textarea, select, .bottom-bar, .composer, [data-no-pull]';

/** Steht der berührte Bereich ganz oben (Fenster und alle scrollbaren Eltern)? */
function atTop(target: Element): boolean {
  if (window.scrollY > 0) return false;
  for (let el: Element | null = target; el && el !== document.body; el = el.parentElement) {
    if (el.scrollTop > 0 && el.scrollHeight > el.clientHeight) {
      const { overflowY } = getComputedStyle(el);
      if (overflowY === 'auto' || overflowY === 'scroll') return false;
    }
  }
  return true;
}

/**
 * „Zum Aktualisieren ziehen“ für alle Seiten: Wer ganz oben die Seite nach unten zieht,
 * sieht oben einen Kreis mit Pfeil; nach genug Strecke loslassen lädt alle gerade
 * angezeigten Daten neu (TanStack Query), der Kreis dreht sich solange.
 * Nur mit einem Finger und nur senkrecht; Ziehen von Aufgaben im Kalender (das die Bewegung
 * selbst abfängt) und Pinch-Zoom haben Vorrang.
 */
export function PullToRefresh() {
  const queryClient = useQueryClient();
  const [pull, setPull] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const busy = useRef(false);

  useEffect(() => {
    let start: { x: number; y: number } | null = null;
    let active = false;
    let distance = 0;

    const reset = () => {
      start = null;
      active = false;
      distance = 0;
    };

    function onStart(e: TouchEvent) {
      reset();
      if (busy.current || e.touches.length !== 1) return;
      const target = e.target as Element;
      if (target.closest(IGNORE) || !atTop(target)) return;
      const touch = e.touches[0]!;
      start = { x: touch.clientX, y: touch.clientY };
    }

    function onMove(e: TouchEvent) {
      if (!start) return;
      // zweiter Finger (Pinch) oder eine Geste, die die Bewegung schon abfängt
      if (e.touches.length !== 1 || (e.defaultPrevented && !active)) {
        if (active) setPull(0);
        reset();
        return;
      }
      const touch = e.touches[0]!;
      const dy = touch.clientY - start.y;
      const dx = touch.clientX - start.x;
      if (!active) {
        if (dy > 8 && dy > Math.abs(dx) * 1.5) active = true;
        else if (dy < 0 || Math.abs(dx) > 10) {
          reset();
          return;
        } else return;
      }
      if (!nativeBounce()) e.preventDefault();
      // gedämpft: je weiter, desto schwerer
      distance = Math.min(MAX_PULL, Math.max(0, dy) * 0.5);
      setPull(distance);
    }

    async function onEnd() {
      if (!active) {
        reset();
        return;
      }
      const go = distance >= THRESHOLD;
      reset();
      if (!go) {
        setPull(0);
        return;
      }
      busy.current = true;
      setRefreshing(true);
      setPull(THRESHOLD);
      const started = Date.now();
      try {
        await queryClient.refetchQueries({ type: 'active' });
      } finally {
        await new Promise((r) => setTimeout(r, Math.max(0, MIN_SPIN_MS - (Date.now() - started))));
        busy.current = false;
        setRefreshing(false);
        setPull(0);
      }
    }

    window.addEventListener('touchstart', onStart, { passive: true });
    window.addEventListener('touchmove', onMove, { passive: false });
    window.addEventListener('touchend', onEnd);
    window.addEventListener('touchcancel', onEnd);
    return () => {
      window.removeEventListener('touchstart', onStart);
      window.removeEventListener('touchmove', onMove);
      window.removeEventListener('touchend', onEnd);
      window.removeEventListener('touchcancel', onEnd);
    };
  }, [queryClient]);

  const progress = Math.min(1, pull / THRESHOLD);
  const style = {
    '--pull': `${pull}px`,
    '--pull-progress': progress,
  } as CSSProperties;

  return (
    <div
      className={`pull-refresh${pull > 0 || refreshing ? ' visible' : ''}${refreshing ? ' refreshing' : ''}${pull === 0 ? ' settle' : ''}`}
      style={style}
      role="status"
      aria-live="polite"
    >
      <span className="pull-refresh-circle">
        {refreshing ? (
          <ArrowClockwiseIcon className="icon-sm pull-refresh-spin" weight="bold" aria-hidden />
        ) : (
          <ArrowDownIcon
            className={
              progress >= 1 ? 'icon-sm pull-refresh-arrow ready' : 'icon-sm pull-refresh-arrow'
            }
            weight="bold"
            aria-hidden
          />
        )}
      </span>
      <span className="visually-hidden">{refreshing ? 'Wird aktualisiert' : ''}</span>
    </div>
  );
}
