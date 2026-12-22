import { useEffect, useRef, useState, type PointerEvent, type RefObject } from 'react';
import { MINUTES_PER_DAY } from '@gepurzel/shared';

/** Raster beim Ziehen: Viertelstunden */
const SNAP = 15;
/** Auf dem Handy startet Verschieben erst nach kurzem Halten, sonst scrollt man nur */
const LONG_PRESS_MS = 350;
const MOVE_TOLERANCE_PX = 8;

export type DragPreview = { id: string; startMinute: number; durationMinutes: number };
type Mode = 'move' | 'resize';

type DragState = {
  id: string;
  mode: Mode;
  pointerId: number;
  startY: number;
  start: number;
  duration: number;
  active: boolean;
  moved: boolean;
  timer?: number;
};

const snap = (minutes: number) => Math.round(minutes / SNAP) * SNAP;

/**
 * Aufgaben im Tagesraster verschieben (Block halten und ziehen) und ihre Dauer ändern
 * (Griff unten am Block). Während des Ziehens zeigt `preview` die neue Lage; beim Loslassen
 * meldet `onCommit` Beginn und Dauer. Ein Tippen ohne Ziehen bleibt ein normaler Klick.
 */
export function useTaskDrag(
  gridRef: RefObject<HTMLElement | null>,
  onCommit: ((id: string, startMinute: number, durationMinutes: number) => void) | undefined,
) {
  const [preview, setPreviewState] = useState<DragPreview | null>(null);
  // aktuelle Lage auch außerhalb des Renderns (für das Loslassen)
  const latest = useRef<DragPreview | null>(null);
  const setPreview = (next: DragPreview | null) => {
    latest.current = next;
    setPreviewState(next);
  };
  const state = useRef<DragState | null>(null);
  // Klick direkt nach dem Ziehen nicht als „öffnen“ werten
  const suppressClick = useRef(false);

  // Während des Ziehens darf der Finger nicht die Seite scrollen
  useEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;
    const block = (e: TouchEvent) => {
      if (state.current?.active) e.preventDefault();
    };
    grid.addEventListener('touchmove', block, { passive: false });
    return () => grid.removeEventListener('touchmove', block);
  }, [gridRef]);

  const activate = () => {
    const current = state.current;
    if (!current) return;
    current.active = true;
    navigator.vibrate?.(10);
    setPreview({ id: current.id, startMinute: current.start, durationMinutes: current.duration });
  };

  const end = () => {
    const current = state.current;
    if (current?.timer) window.clearTimeout(current.timer);
    state.current = null;
    setPreview(null);
  };

  function bind(id: string, start: number, duration: number, mode: Mode) {
    if (!onCommit) return {};
    return {
      onPointerDown(e: PointerEvent<HTMLElement>) {
        if (e.button !== 0) return;
        if (mode === 'resize') e.stopPropagation();
        state.current = {
          id,
          mode,
          pointerId: e.pointerId,
          startY: e.clientY,
          start,
          duration,
          active: false,
          moved: false,
        };
        // Griff und Maus: sofort; Finger auf dem Block: erst nach kurzem Halten
        if (mode === 'resize') activate();
        else if (e.pointerType === 'touch') {
          state.current.timer = window.setTimeout(activate, LONG_PRESS_MS);
        }
        e.currentTarget.setPointerCapture(e.pointerId);
      },
      onPointerMove(e: PointerEvent<HTMLElement>) {
        const current = state.current;
        const grid = gridRef.current;
        if (!current || !grid || e.pointerId !== current.pointerId) return;
        const dy = e.clientY - current.startY;
        if (!current.active) {
          if (Math.abs(dy) < MOVE_TOLERANCE_PX) return;
          // Finger bewegt vor Ablauf des Haltens: das ist Scrollen, kein Ziehen
          if (e.pointerType === 'touch') return end();
          activate();
        }
        const minutes = snap((dy / grid.getBoundingClientRect().height) * MINUTES_PER_DAY);
        current.moved = current.moved || minutes !== 0;
        if (current.mode === 'move') {
          const next = Math.min(
            Math.max(0, current.start + minutes),
            MINUTES_PER_DAY - current.duration,
          );
          setPreview({ id, startMinute: next, durationMinutes: current.duration });
        } else {
          const next = Math.min(
            Math.max(SNAP, current.duration + minutes),
            MINUTES_PER_DAY - current.start,
          );
          setPreview({ id, startMinute: current.start, durationMinutes: next });
        }
      },
      onPointerUp(e: PointerEvent<HTMLElement>) {
        const current = state.current;
        if (!current || e.pointerId !== current.pointerId) return;
        const result = latest.current;
        if (current.active && current.moved && result) {
          suppressClick.current = true;
          window.setTimeout(() => (suppressClick.current = false), 0);
          onCommit?.(result.id, result.startMinute, result.durationMinutes);
        }
        end();
      },
      onPointerCancel: end,
    };
  }

  return {
    preview,
    bind,
    /** true direkt nach einem Ziehen: den folgenden Klick ignorieren */
    consumeClick: () => suppressClick.current,
  };
}
