import { describe, expect, it } from 'vitest';
import tokens from '../styles/tokens.css?raw';
import { ACCENT_PRESETS, ACCENT_TOKENS, contrast, DEFAULT_ACCENT, deriveTheme } from './theme';

const rgb = (hex: string): [number, number, number] => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

describe('deriveTheme', () => {
  it('behält die gewählte Farbe als Primärfarbe', () => {
    expect(deriveTheme('#2f6fd0').primary).toBe('#2f6fd0');
  });

  it('entspricht für die Standardfarbe den Werten in tokens.css', () => {
    const theme = deriveTheme(DEFAULT_ACCENT);
    for (const [key, token] of Object.entries(ACCENT_TOKENS)) {
      expect(tokens).toContain(`${token}: ${theme[key as keyof typeof theme]};`);
    }
  });

  it('leitet eine helle, zurückhaltende Fläche ab', () => {
    expect(Math.min(...rgb(deriveTheme('#2f6fd0').subtle))).toBeGreaterThan(200);
  });

  it('wählt weiße Schrift auf dunklen und dunkle auf hellen Farben', () => {
    expect(deriveTheme('#111111').onPrimary).toBe('#ffffff');
    expect(deriveTheme('#f5d33f').onPrimary).toBe('#111111');
  });

  it('hält Schrift auf jedem Untergrund lesbar, auch bei ungewöhnlichen Farben', () => {
    const colors = ['#ffffff', '#000000', '#f5d33f', '#00ff00', '#ff00ff', '#8fb8de'];
    for (const hex of [...colors, ...ACCENT_PRESETS.map((p) => p.hex)]) {
      const t = deriveTheme(hex);
      for (const ground of ['#ffffff', '#edece8', t.subtle]) {
        expect(contrast(rgb(t.text), rgb(ground))).toBeGreaterThanOrEqual(4.5);
      }
      expect(contrast(rgb(t.onPrimary), rgb(t.primary))).toBeGreaterThanOrEqual(4);
      expect(contrast(rgb(t.secondary), rgb(t.secondaryBackground))).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('lässt fast weiße Farben auf Weiß noch erkennen', () => {
    expect(contrast(rgb(deriveTheme('#ffffff').primary), [255, 255, 255])).toBeGreaterThan(1.4);
  });

  it('macht den gedrückten Zustand dunkler', () => {
    const [r] = rgb(deriveTheme('#d0443a').pressed);
    expect(r).toBeLessThan(0xd0);
  });
});
