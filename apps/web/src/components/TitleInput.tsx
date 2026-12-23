import { useLayoutEffect, useRef } from 'react';
import { plainLabel } from '../lib/noAutofill';

function fitHeight(el: HTMLTextAreaElement) {
  // Safari misst einen mehrzeiligen Platzhalter nicht mit: kurz als Text einsetzen
  const empty = el.value === '' && el.placeholder !== '';
  if (empty) el.value = el.placeholder;
  el.style.height = 'auto';
  el.style.height = `${el.scrollHeight}px`;
  if (empty) el.value = '';
}

/**
 * Textfeld so hoch wie sein Inhalt. Gemessen wird auch, sobald sich die Breite ändert: Beim
 * Einhängen ist der Sheet noch geschlossen (Höhe 0), erst danach öffnet er sich.
 */
function useAutoHeight(value: string) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    if (ref.current) fitHeight(ref.current);
  }, [value]);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    let width = 0;
    const observer = new ResizeObserver(() => {
      if (el.clientWidth === width) return;
      width = el.clientWidth;
      fitHeight(el);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return ref;
}

/**
 * Mehrzeiliger Text ohne Bezeichnung, wächst mit: allein in einer Gruppe so hoch wie eine Zeile,
 * unter einem `TitleInput` als dessen Notiz.
 */
export function NoteInput({
  label = 'Notiz',
  placeholder = 'Notiz hinzufügen',
  value,
  onChange,
}: {
  label?: string;
  placeholder?: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const ref = useAutoHeight(value);
  return (
    <textarea
      ref={ref}
      className="note-input"
      rows={1}
      autoComplete="off"
      aria-label={plainLabel(label)}
      placeholder={plainLabel(placeholder)}
      value={value}
      maxLength={2000}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}

/**
 * Titel eines Eintrags: groß und fett als erstes in einer `ListGroup`. Wächst bei langen Titeln
 * mit; Enter speichert das Formular (kein Zeilenumbruch).
 */
export function TitleInput({
  label = 'Titel',
  placeholder = label,
  value,
  onChange,
  autoFocus = false,
  maxLength = 200,
}: {
  label?: string;
  placeholder?: string;
  value: string;
  onChange: (value: string) => void;
  autoFocus?: boolean;
  maxLength?: number;
}) {
  const ref = useAutoHeight(value);
  return (
    <textarea
      ref={ref}
      className="title-input"
      rows={1}
      autoComplete="off"
      aria-label={plainLabel(label)}
      placeholder={plainLabel(placeholder)}
      value={value}
      maxLength={maxLength}
      onChange={(e) => onChange(e.target.value.replace(/\s*\n\s*/g, ' '))}
      onKeyDown={(e) => {
        if (e.key !== 'Enter' || e.nativeEvent.isComposing) return;
        e.preventDefault();
        e.currentTarget.form?.requestSubmit();
      }}
      data-autofocus={autoFocus || undefined}
      enterKeyHint="done"
      required
    />
  );
}
