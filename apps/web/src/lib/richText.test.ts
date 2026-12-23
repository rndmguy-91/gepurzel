import { describe, expect, it } from 'vitest';
import { countWords, parseRichText } from './richText';

const plain = (text: string) =>
  parseRichText(text).map((b) => ({
    ...(b.marker ? { marker: b.marker } : {}),
    text: b.words
      .map((w) => (w.newline ? '\n' : '') + w.segments.map((s) => s.text).join(''))
      .join(' '),
  }));

describe('parseRichText', () => {
  it('trennt Absätze, Zeilen und Listen', () => {
    expect(
      plain('Diese Woche:\n– Sofa aussuchen\n- Müll\n2. Kochen\n\nSonst nichts.\nWirklich.'),
    ).toEqual([
      { text: 'Diese Woche:' },
      { marker: '–', text: 'Sofa aussuchen' },
      { marker: '–', text: 'Müll' },
      { marker: '2.', text: 'Kochen' },
      { text: 'Sonst nichts. \nWirklich.' },
    ]);
  });

  it('erkennt Auszeichnungen, auch mitten im Wort', () => {
    const [block] = parseRichText(
      'Dein **Termin in Bonn**, *jetzt* mit `Code` und snake_case_wort.',
    );
    const words = block!.words.map((w) => w.segments);
    expect(words[1]).toEqual([{ text: 'Termin', bold: true }]);
    expect(words[3]).toEqual([{ text: 'Bonn', bold: true }, { text: ',' }]);
    expect(words[4]).toEqual([{ text: 'jetzt', italic: true }]);
    expect(words[6]).toEqual([{ text: 'Code', code: true }]);
    expect(words[8]).toEqual([{ text: 'snake_case_wort.' }]);
  });

  it('macht aus Links reinen Text', () => {
    expect(plain('Schau [hier](https://example.test/x) nach.')).toEqual([
      { text: 'Schau hier nach.' },
    ]);
  });

  it('zählt Wörter und verkraftet leeren Text', () => {
    expect(countWords(parseRichText('Eins zwei\n\n- drei'))).toBe(3);
    expect(parseRichText('  \n ')).toEqual([]);
  });
});
