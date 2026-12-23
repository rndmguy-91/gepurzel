import { describe, expect, it } from 'vitest';
import { blaaDelay, createBlaa, renewWord, translationMs } from './blaa';

/** Wiederholbarer Zufall */
function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}
const take = (n: number, seed = 7) => {
  const next = createBlaa(seeded(seed));
  return Array.from({ length: n }, next);
};

describe('Blå-Sprache', () => {
  it('kennt nur drei Wörter, ungefähr 55/30/15 verteilt', () => {
    const count: Record<string, number> = {};
    for (const word of take(6000)) {
      const bare = word.replace(/[.,!…]+$/, '').toLowerCase();
      count[bare] = (count[bare] ?? 0) + 1;
    }
    expect(Object.keys(count).sort()).toEqual(['bla', 'laber', 'palaber']);
    expect(count['bla']! / 6000).toBeCloseTo(0.55, 1);
    expect(count['laber']! / 6000).toBeCloseTo(0.3, 1);
    expect(count['palaber']! / 6000).toBeCloseTo(0.15, 1);
  });

  it('bildet Sätze: groß nach dem Satzende, Kommas nur mittendrin', () => {
    const words = take(400);
    words.forEach((word, i) => {
      const start = i === 0 || /[.!…]$/.test(words[i - 1]!);
      if (start) expect(word[0]).toBe(word[0]!.toUpperCase());
      else expect(word).toMatch(/^(bla|laber|Palaber)[.,!…]?$/);
    });
    const text = words.join(' ');
    expect(text).toMatch(/,/);
    expect(text).toMatch(/!/);
    expect(text).toMatch(/…/);
  });

  it('erneuert Wörter an Ort und Stelle, ohne Sätze zu zerreißen', () => {
    const random = seeded(5);
    let words = ['Bla', 'laber,', 'Palaber.', 'Laber', 'bla!'];
    for (let i = 0; i < 100; i++) {
      const at = i % words.length;
      const text = renewWord(words, at, random);
      words = words.map((w, k) => (k === at ? text : w));
    }
    expect(words.join(' ')).toMatch(
      /^(Bla|Laber|Palaber) (bla|laber|Palaber), (bla|laber|Palaber)\. (Bla|Laber|Palaber) (bla|laber|Palaber)!$/,
    );
  });

  it('ist jedes Mal anders und bleibt im Takt', () => {
    expect(take(20, 1)).not.toEqual(take(20, 2));
    const random = seeded(3);
    for (let i = 0; i < 50; i++) {
      const ms = blaaDelay(random);
      expect(ms).toBeGreaterThanOrEqual(130);
      expect(ms).toBeLessThanOrEqual(210);
    }
    expect(translationMs(3)).toBe(300);
    expect(translationMs(500)).toBe(2600);
  });
});
