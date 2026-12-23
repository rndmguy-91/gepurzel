import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { BLAA_MAX_WORDS, blaaDelay, createBlaa, renewWord, translationMs } from '../lib/blaa';
import { prefersReducedMotion } from '../lib/reducedMotion';
import { countWords, type Block } from '../lib/richText';
import { RichText } from './RichText';

type Spoken = { id: number; text: string };

/**
 * Der Hai spricht: Wörter der Blå-Sprache erscheinen eins nach dem anderen. Dauert es länger,
 * erneuern sie sich an Ort und Stelle, statt die Blase wachsen zu lassen. Sobald `answer` da
 * ist, ersetzt die Antwort sie von links nach rechts; danach meldet `onDone` Vollzug.
 * Hält den schnellen Zustand für sich: der übrige Verlauf rendert dabei nicht neu.
 */
export function BlaaText({
  answer,
  onDone,
}: {
  /** null = noch keine Antwort */
  answer: Block[] | null;
  onDone: () => void;
}) {
  const [still] = useState(prefersReducedMotion);
  const [next] = useState(() => createBlaa());
  const [spoken, setSpoken] = useState<Spoken[]>(() =>
    Array.from({ length: still ? 6 : 1 }, (_, id) => ({ id, text: next() })),
  );
  /** Übersetzter Anteil, 0 bis 1 */
  const [progress, setProgress] = useState(0);
  const translating = answer !== null;
  const lastId = useRef(1000);

  // Sprechen: erst Wörter anhängen, dann nur noch austauschen. Beim Übersetzen stehen sie still,
  // damit der Rest der Zeile nicht springt.
  useEffect(() => {
    if (still || translating) return;
    let timer = 0;
    const speak = () => {
      const id = (lastId.current += 1);
      const text = next();
      setSpoken((list) => {
        if (list.length < BLAA_MAX_WORDS) return [...list, { id, text }];
        const at = id % list.length;
        const renewed = renewWord(
          list.map((w) => w.text),
          at,
        );
        return list.map((w, i) => (i === at ? { id, text: renewed } : w));
      });
      timer = window.setTimeout(speak, blaaDelay());
    };
    timer = window.setTimeout(speak, blaaDelay());
    return () => window.clearTimeout(timer);
  }, [next, still, translating]);

  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  }, [onDone]);

  // Übersetzen, sobald die Antwort da ist
  useEffect(() => {
    if (!answer) return;
    const duration = still ? 0 : translationMs(countWords(answer));
    let frame = 0;
    let started: number | null = null;
    const step = (now: number) => {
      started ??= now;
      const part = duration === 0 ? 1 : Math.min(1, (now - started) / duration);
      setProgress(part);
      if (part < 1) frame = requestAnimationFrame(step);
      else done.current();
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [answer, still]);

  // Ausgetauschte Wörter sind verschieden lang: einmal erreichte Höhe halten, solange er wartet
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    if (translating) el.style.minHeight = '';
    else el.style.minHeight = `${el.offsetHeight}px`;
  }, [spoken, translating]);

  const total = answer ? countWords(answer) : 0;
  const shown = Math.floor(progress * total);
  const rest = spoken.slice(Math.floor(progress * spoken.length));
  return (
    <div ref={box} className="chat-text">
      <RichText
        blocks={answer ?? []}
        shown={shown}
        tail={rest.map((w, i) => (
          <span key={w.id} className="chat-blaa">
            {i > 0 && ' '}
            {w.text}
          </span>
        ))}
      />
    </div>
  );
}
