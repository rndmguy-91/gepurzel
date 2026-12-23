/**
 * Blå-Sprache: was der Hai sagt, bis die Antwort da ist. Rein lokal erzeugt, geht nie an die KI
 * und wird nirgends gespeichert. Es gibt nur drei Wörter.
 */
const WORDS = [
  { word: 'bla', weight: 55 },
  { word: 'laber', weight: 30 },
  { word: 'Palaber', weight: 15 },
] as const;

const TOTAL = WORDS.reduce((sum, w) => sum + w.weight, 0);

function pick(random: () => number): string {
  let rest = random() * TOTAL;
  for (const { word, weight } of WORDS) {
    rest -= weight;
    if (rest < 0) return word;
  }
  return WORDS[0].word;
}

const capital = (word: string) => word[0]!.toUpperCase() + word.slice(1);

/**
 * Liefert endlos Wörter mit Satzzeichen: Sätze aus 4–8 Wörtern, am Anfang groß, dazwischen
 * gelegentlich ein Komma, am Ende Punkt, „…“ oder „!“.
 */
export function createBlaa(random: () => number = Math.random): () => string {
  let left = 0;
  let sinceComma = 0;
  return () => {
    const first = left === 0;
    if (first) {
      left = 4 + Math.floor(random() * 5);
      sinceComma = 0;
    }
    left -= 1;
    sinceComma += 1;
    const word = first ? capital(pick(random)) : pick(random);
    if (left === 0) {
      const end = random();
      return word + (end < 0.6 ? '.' : end < 0.8 ? '…' : '!');
    }
    if (sinceComma >= 2 && left >= 2 && random() < 0.28) {
      sinceComma = 0;
      return `${word},`;
    }
    return word;
  };
}

const SENTENCE_END = /[.!…]$/;

/** Neues Wort für die Stelle `at`: Satzzeichen und Satzanfang bleiben, wie sie dort sind */
export function renewWord(words: string[], at: number, random: () => number = Math.random): string {
  const before = words[at - 1];
  const word = pick(random);
  const mark = /[.,!…]*$/.exec(words[at] ?? '')?.[0] ?? '';
  return (before === undefined || SENTENCE_END.test(before) ? capital(word) : word) + mark;
}

/** Abstand bis zum nächsten Wort in ms */
export const blaaDelay = (random: () => number = Math.random) => 130 + random() * 80;

/** Höchstens so viele Wörter stehen gleichzeitig da (gut zwei bis drei Zeilen) */
export const BLAA_MAX_WORDS = 15;

/** So lange blendet ein einzelnes Wort über */
export const WORD_FADE_MS = 520;

/**
 * Zeit in ms, bis das letzte Wort der Antwort zu erscheinen beginnt: ruhig zum Mitlesen, bei
 * langen Antworten gedeckelt
 */
export const translationMs = (words: number) => Math.min(2600, Math.max(300, words * 75));
