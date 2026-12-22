import { describe, expect, it } from 'vitest';
import { ACCENT_PRESETS, contrast, deriveTheme } from './theme';

const rgb = (hex: string): [number, number, number] => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

describe('deriveTheme', () => {
  it('behält die gewählte Farbe als Primärfarbe', () => {
    expect(deriveTheme('#2f6fd0').primary).toBe('#2f6fd0');
  });

  it('leitet einen hellen Pastellton ab', () => {
    const soft = rgb(deriveTheme('#2f6fd0').soft);
    expect(Math.min(...soft)).toBeGreaterThan(200);
  });

  it('wählt weiße Schrift auf dunklen und dunkle auf hellen Farben', () => {
    expect(deriveTheme('#111111').onPrimary).toBe('#ffffff');
    expect(deriveTheme('#f5d33f').onPrimary).toBe('#111111');
  });

  it('hält Schrift in Primärfarbe auf Pastell immer lesbar, auch bei Gelb', () => {
    for (const hex of ['#f5d33f', '#e07020', '#00ff00', ...ACCENT_PRESETS.map((p) => p.hex)]) {
      const t = deriveTheme(hex);
      expect(contrast(rgb(t.ink), rgb(t.soft))).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('macht den gedrückten Zustand dunkler', () => {
    const [r] = rgb(deriveTheme('#d0443a').pressed);
    expect(r).toBeLessThan(0xd0);
  });
});
