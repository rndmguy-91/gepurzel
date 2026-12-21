import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';

/** Wie viele Abschnitte (Monate/Jahre) beim Erreichen des Randes nachgeladen werden. */
const BATCH = 12;
/** Erst nachladen, wenn das Scrollen so lange ruht: iOS verträgt kein Umsetzen mitten im Schwung. */
const SCROLL_IDLE_MS = 160;

/**
 * Endloses senkrechtes Scrollen durch Abschnitte (Monate oder Jahre) im Fenster.
 * Startet beim Anker, lädt oben und unten nach und meldet, welcher Abschnitt
 * gerade oben unter der Kopfzeile steht (für die Überschrift).
 */
export function InfiniteScroller({
  anchor,
  step,
  render,
  onVisibleChange,
  onRangeChange,
  topOffset,
}: {
  anchor: Date;
  /** Abschnitt Nummer `offset` relativ zum Anker */
  step: (anchor: Date, offset: number) => Date;
  render: (section: Date) => ReactNode;
  onVisibleChange: (section: Date) => void;
  /** Erster und letzter gerenderter Abschnitt, z. B. um Termine zu laden */
  onRangeChange: (first: Date, last: Date) => void;
  /** Höhe der festen Kopfzeile in Pixeln */
  topOffset: () => number;
}) {
  // Großzügiger Vorrat in beide Richtungen, damit selten nachgeladen werden muss
  const [range, setRange] = useState({ start: -BATCH, end: BATCH });
  const sectionRefs = useRef(new Map<number, HTMLElement>());
  const topSentinel = useRef<HTMLDivElement>(null);
  const bottomSentinel = useRef<HTMLDivElement>(null);
  /** Abschnitt, der vor dem Voranstellen sichtbar war, und seine Position im Fenster */
  const keep = useRef<{ offset: number; top: number } | null>(null);
  const visible = useRef<number | null>(null);
  const latest = useRef({ onVisibleChange, onRangeChange, step, anchor, topOffset });
  useEffect(() => {
    latest.current = { onVisibleChange, onRangeChange, step, anchor, topOffset };
  });

  // Beim ersten Anzeigen zum Anker springen
  useLayoutEffect(() => {
    const el = sectionRefs.current.get(0);
    if (el) {
      window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - topOffset() });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- nur beim Einhängen
  }, []);

  // Nach dem Voranstellen den sichtbaren Abschnitt an derselben Stelle halten
  useLayoutEffect(() => {
    if (keep.current) {
      const el = sectionRefs.current.get(keep.current.offset);
      if (el) window.scrollBy(0, el.getBoundingClientRect().top - keep.current.top);
      keep.current = null;
    }
    const { step: s, anchor: a } = latest.current;
    latest.current.onRangeChange(s(a, range.start), s(a, range.end));
  }, [range.start, range.end]);

  // Ränder beobachten und nachladen – oben erst, wenn das Scrollen ruht
  useEffect(() => {
    let topVisible = false;
    let idleTimer: ReturnType<typeof setTimeout> | undefined;
    const prepend = () => {
      if (!topVisible) return;
      const offset = visible.current ?? 0;
      const el = sectionRefs.current.get(offset);
      keep.current = { offset, top: el?.getBoundingClientRect().top ?? 0 };
      setRange((r) => ({ ...r, start: r.start - BATCH }));
    };
    const onScroll = () => {
      clearTimeout(idleTimer);
      idleTimer = setTimeout(prepend, SCROLL_IDLE_MS);
    };
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.target === topSentinel.current) {
            topVisible = entry.isIntersecting;
            if (topVisible) onScroll();
          } else if (entry.isIntersecting) {
            // Unten anhängen verschiebt nichts Sichtbares, das geht sofort
            setRange((r) => ({ ...r, end: r.end + BATCH }));
          }
        }
      },
      { rootMargin: '1200px 0px' },
    );
    if (topSentinel.current) observer.observe(topSentinel.current);
    if (bottomSentinel.current) observer.observe(bottomSentinel.current);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', onScroll);
      clearTimeout(idleTimer);
    };
  }, []);

  // Sichtbaren Abschnitt bestimmen
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const line = latest.current.topOffset() + 40;
      let current: number | null = null;
      for (const [offset, el] of [...sectionRefs.current].sort((a, b) => a[0] - b[0])) {
        if (el.getBoundingClientRect().top <= line) current = offset;
      }
      current ??= Math.min(...sectionRefs.current.keys());
      if (current !== visible.current) {
        visible.current = current;
        latest.current.onVisibleChange(latest.current.step(latest.current.anchor, current));
      }
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);

  const offsets = Array.from({ length: range.end - range.start + 1 }, (_, i) => range.start + i);

  return (
    <div className="infinite">
      <div ref={topSentinel} className="infinite-sentinel" />
      {offsets.map((offset) => (
        <section
          key={offset}
          ref={(el) => {
            if (el) sectionRefs.current.set(offset, el);
            else sectionRefs.current.delete(offset);
          }}
        >
          {render(step(anchor, offset))}
        </section>
      ))}
      <div ref={bottomSentinel} className="infinite-sentinel" />
    </div>
  );
}
