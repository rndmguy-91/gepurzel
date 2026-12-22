/**
 * Persönliches Farbschema: Jede Person wählt eine Primärfarbe (Profil). Daraus leitet die App
 * alle Akzent-Tokens ab und setzt sie auf <html>:
 *
 * - `--color-primary`         die gewählte Farbe: Plus-Knöpfe, Buttons, Schalter, Häkchen
 * - `--color-primary-pressed` etwas dunkler, für den gedrückten Zustand
 * - `--color-on-primary`      Schrift/Icon auf der Primärfarbe (weiß oder fast schwarz)
 * - `--color-primary-soft`    Pastellton für Hintergründe gewählter Chips und Flächen
 * - `--color-primary-ink`     Primärfarbe als Schrift/Icon auf Weiß oder Pastell, notfalls
 *                             abgedunkelt, damit sie lesbar bleibt (z. B. bei Gelb)
 *
 * Informationsfarben (Mülltonnen, Kategorien) sind davon unabhängig.
 */

export const DEFAULT_ACCENT = '#111111';

/** Vorschläge im Profil; jede andere Farbe geht über das Farbrad */
export const ACCENT_PRESETS: { name: string; hex: string }[] = [
  { name: 'Schwarz', hex: DEFAULT_ACCENT },
  { name: 'Blau', hex: '#2f6fd0' },
  { name: 'Petrol', hex: '#0f7c80' },
  { name: 'Grün', hex: '#2f8a4c' },
  { name: 'Violett', hex: '#6b4fd8' },
  { name: 'Beere', hex: '#c2387a' },
  { name: 'Rot', hex: '#d0443a' },
  { name: 'Orange', hex: '#e07020' },
];

type Rgb = [number, number, number];

function toRgb(hex: string): Rgb {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function toHex([r, g, b]: Rgb): string {
  return `#${[r, g, b].map((c) => Math.round(c).toString(16).padStart(2, '0')).join('')}`;
}

/** Anteil `amount` (0–1) von `b` in `a` mischen */
function mix(a: Rgb, b: Rgb, amount: number): Rgb {
  const at = (x: number, y: number) => x + (y - x) * amount;
  return [at(a[0], b[0]), at(a[1], b[1]), at(a[2], b[2])];
}

function channel(c: number): number {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

function luminance([r, g, b]: Rgb): number {
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

export function contrast(a: Rgb, b: Rgb): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

const WHITE: Rgb = [255, 255, 255];
const BLACK: Rgb = [0, 0, 0];
const DARK: Rgb = toRgb('#111111');

export interface AccentTheme {
  primary: string;
  pressed: string;
  onPrimary: string;
  soft: string;
  ink: string;
}

export function deriveTheme(hex: string): AccentTheme {
  const primary = toRgb(hex);
  // Pastell: wenig Farbe in viel Weiß – hell und nicht zu gesättigt
  const soft = mix(primary, WHITE, 0.86);
  // Schrift auf Pastell/Weiß: so lange abdunkeln, bis sie gut lesbar ist (AA, 4.5:1)
  let ink = primary;
  for (let step = 1; contrast(ink, soft) < 4.5 && step <= 10; step++) {
    ink = mix(primary, BLACK, step * 0.08);
  }
  return {
    primary: toHex(primary),
    pressed: toHex(mix(primary, BLACK, 0.18)),
    // Weiß, solange es auf der Farbe lesbar ist (große, halbfette Schrift: 3:1), sonst dunkel
    onPrimary: contrast(WHITE, primary) >= 3 ? '#ffffff' : toHex(DARK),
    soft: toHex(soft),
    ink: toHex(ink),
  };
}

const STORAGE_KEY = 'gepurzel.accent';

/** Farbschema setzen (null = Standard Schwarz) und für den nächsten Start merken */
export function applyAccent(hex: string | null): void {
  const theme = deriveTheme(hex ?? DEFAULT_ACCENT);
  const style = document.documentElement.style;
  style.setProperty('--color-primary', theme.primary);
  style.setProperty('--color-primary-pressed', theme.pressed);
  style.setProperty('--color-on-primary', theme.onPrimary);
  style.setProperty('--color-primary-soft', theme.soft);
  style.setProperty('--color-primary-ink', theme.ink);
  try {
    if (hex) localStorage.setItem(STORAGE_KEY, hex);
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    // privater Modus o. Ä.: dann eben ohne Merken
  }
}

/** Beim Start sofort die zuletzt bekannte Farbe setzen, damit nichts aufflackert */
export function applyStoredAccent(): void {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored && /^#[0-9a-f]{6}$/i.test(stored)) applyAccent(stored);
  } catch {
    // ohne Speicher bleibt es beim Standard aus tokens.css
  }
}
