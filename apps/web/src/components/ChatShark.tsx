import { useEffect, useRef, useState } from 'react';
import { prefersReducedMotion } from '../lib/reducedMotion';

const NOD: Keyframe[] = [
  { transform: 'translateY(1px) rotate(-4deg)' },
  { transform: 'translateY(-2px) rotate(5deg)' },
];
const NOD_MS = 470;
/** So lange dauert der Übergang zurück in die Ruhe */
const REST_MS = 260;

/**
 * Der Hai neben seiner Sprechblase, zu ihr gedreht. Spricht er, liegt die Fassung mit bewegtem
 * Mund über der ruhigen (die Mundbewegung steckt in der SVG selbst), dazu nickt er leicht.
 * Danach blendet beides sanft zurück, und nur das ruhige Bild bleibt.
 */
export function ChatShark({ speaking }: { speaking: boolean }) {
  const head = useRef<HTMLSpanElement>(null);
  const [still] = useState(prefersReducedMotion);
  /** Bild mit Mundbewegung noch da (auch beim Ausblenden) */
  const [mouth, setMouth] = useState(speaking);
  if (speaking && !mouth) setMouth(true);

  useEffect(() => {
    if (speaking || !mouth) return;
    const timer = window.setTimeout(() => setMouth(false), REST_MS);
    return () => window.clearTimeout(timer);
  }, [speaking, mouth]);

  useEffect(() => {
    const el = head.current;
    if (!el || !speaking || still) return;
    const nod = el.animate(NOD, {
      duration: NOD_MS,
      easing: 'ease-in-out',
      iterations: Infinity,
      direction: 'alternate',
    });
    return () => {
      // aus der aktuellen Haltung weich in die Ruhelage
      const from = getComputedStyle(el).transform;
      nod.cancel();
      if (el.isConnected) {
        el.animate([{ transform: from }, { transform: 'none' }], {
          duration: REST_MS,
          easing: 'ease-out',
        });
      }
    };
  }, [speaking, still]);

  return (
    <span className="chat-shark" aria-hidden>
      <span ref={head} className="chat-shark-head">
        <img src="/ki-hai.svg" alt="" draggable={false} />
        {mouth && !still && (
          <img
            src="/ki-hai-spricht.svg"
            alt=""
            draggable={false}
            className={speaking ? undefined : 'resting'}
          />
        )}
      </span>
    </span>
  );
}
