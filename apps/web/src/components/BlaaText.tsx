import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import {
  BLAA_MAX_WORDS,
  blaaDelay,
  createBlaa,
  renewWord,
  translationMs,
  WORD_FADE_MS,
} from '../lib/blaa';
import { prefersReducedMotion } from '../lib/reducedMotion';
import { countWords, type Block } from '../lib/richText';
import { RichText } from './RichText';

type Spoken = { id: number; text: string };

/**
 * Der Hai spricht: Wörter der Blå-Sprache erscheinen eins nach dem anderen. Dauert es länger,
 * erneuern sie sich an Ort und Stelle, statt die Blase wachsen zu lassen. Sobald `answer` da
 * ist, liegt sie an derselben Stelle über der Blå-Sprache: Wort für Wort blendet die eine aus
 * und die andere ein, die Blase wächst weich auf ihre neue Größe. Danach meldet `onDone` Vollzug.
 * Das Überblenden macht allein CSS (`--word-delay`); der übrige Verlauf rendert nicht neu.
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

  const box = useRef<HTMLDivElement>(null);
  const blaa = useRef<HTMLParagraphElement>(null);
  /** Größe der Blase, solange nur Blå dasteht */
  const size = useRef({ width: 0, height: 0 });
  const spread = answer && !still ? translationMs(countWords(answer)) : 0;

  // Ausgetauschte Wörter sind verschieden lang: einmal erreichte Höhe halten, solange er wartet
  useLayoutEffect(() => {
    const el = box.current;
    if (!el || translating) return;
    el.style.minHeight = `${el.offsetHeight}px`;
    size.current = { width: el.offsetWidth, height: el.offsetHeight };
  }, [spoken, translating]);

  // Die Antwort ist da: Blase von der alten auf die neue Größe, dabei bleiben beide Texte in
  // ihrer eigenen Breite stehen und brechen nicht um
  useLayoutEffect(() => {
    const el = box.current;
    const text = el?.querySelector<HTMLElement>('.chat-translation');
    if (!translating || still || !el || !text || !blaa.current) return;
    const from = size.current;
    blaa.current.style.width = `${from.width}px`;
    el.style.minHeight = '';
    text.style.width = '';
    // Aufgerundet: eine abgeschnittene Nachkommastelle würde das letzte Wort umbrechen
    const width = Math.ceil(text.getBoundingClientRect().width);
    text.style.width = `${width}px`;
    const height = text.offsetHeight;
    const grow = el.animate(
      [
        { width: `${from.width}px`, height: `${from.height}px` },
        { width: `${width}px`, height: `${height}px` },
      ],
      { duration: WORD_FADE_MS + spread * 0.6, easing: 'cubic-bezier(0.3, 0, 0.2, 1)' },
    );
    return () => grow.cancel();
  }, [translating, still, spread]);

  useEffect(() => {
    if (!translating) return;
    const timer = window.setTimeout(() => done.current(), still ? 0 : spread + WORD_FADE_MS);
    return () => window.clearTimeout(timer);
  }, [translating, still, spread]);

  const total = answer ? countWords(answer) : 0;
  // Beide Texte laufen im selben Takt; ist die Antwort kürzer, geht der Rest zügig mit
  const step = total > 1 ? spread / (total - 1) : 0;
  const blaaStep = Math.min(step || Infinity, spread / spoken.length);
  return (
    <div
      ref={box}
      className={translating ? 'chat-text translating' : 'chat-text'}
      style={{ '--word-fade': `${WORD_FADE_MS}ms` } as CSSProperties}
    >
      {answer && (
        <div className="chat-text chat-translation">
          <RichText blocks={answer} wordDelay={(i) => i * step} />
        </div>
      )}
      <p ref={blaa} className="chat-blaa">
        {spoken.map((w, i) => (
          <span
            key={w.id}
            style={
              translating
                ? ({ '--word-delay': `${Math.round(i * blaaStep)}ms` } as CSSProperties)
                : undefined
            }
          >
            {i > 0 && ' '}
            {w.text}
          </span>
        ))}
      </p>
    </div>
  );
}
