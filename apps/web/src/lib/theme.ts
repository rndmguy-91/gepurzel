/**
 * Persönliches Farbschema: Jede Person wählt eine Primärfarbe (Profil). Daraus leitet die App
 * alle Akzent-Tokens ab (Bedeutung in styles/tokens.css) und setzt sie auf <html>. Gespeichert
 * bleibt immer die gewählte Farbe; angepasst wird nur die Darstellung, wo sie sonst nicht
 * lesbar wäre (sehr helle oder grelle Farben).
 *
 * Hintergrund, Flächen und Informationsfarben (Mülltonnen, Kategorien) sind davon unabhängig.
 */

export const DEFAULT_ACCENT = '#137b7c';

/** Vorschläge im Profil; jede andere Farbe geht über das Farbrad */
export const ACCENT_PRESETS: { name: string; hex: string }[] = [
  { name: 'Petrol', hex: DEFAULT_ACCENT },
  { name: 'Blau', hex: '#2f6fd0' },
  { name: 'Grün', hex: '#2f8a4c' },
  { name: 'Violett', hex: '#6b4fd8' },
  { name: 'Beere', hex: '#c2387a' },
  { name: 'Rot', hex: '#d0443a' },
  { name: 'Orange', hex: '#e07020' },
  { name: 'Schwarz', hex: '#111111' },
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
/** Wie in tokens.css: --color-background, --color-surface-secondary, --color-text-secondary */
const BACKGROUND: Rgb = toRgb('#edece8');
const SURFACE_SECONDARY: Rgb = toRgb('#f6f5f2');
const TEXT_SECONDARY: Rgb = toRgb('#6f6b62');

/** Abdunkeln, bis der Kontrast zu allen Untergründen reicht */
function readable(color: Rgb, on: Rgb[], ratio: number): Rgb {
  let result = color;
  for (let step = 1; on.some((c) => contrast(result, c) < ratio) && step <= 12; step++) {
    result = mix(color, BLACK, step * 0.08);
  }
  return result;
}

export interface AccentTheme {
  primary: string;
  hover: string;
  pressed: string;
  text: string;
  subtle: string;
  muted: string;
  onPrimary: string;
  secondary: string;
  secondaryBackground: string;
}

/** Zu jedem abgeleiteten Wert sein Token */
export const ACCENT_TOKENS: Record<keyof AccentTheme, string> = {
  primary: '--color-primary',
  hover: '--color-primary-hover',
  pressed: '--color-primary-pressed',
  text: '--color-primary-text',
  subtle: '--color-primary-subtle',
  muted: '--color-primary-muted',
  onPrimary: '--color-on-primary',
  secondary: '--color-secondary',
  secondaryBackground: '--color-secondary-background',
};

export function deriveTheme(hex: string): AccentTheme {
  // Fast weiße Farben: Schalter und Häkchen müssen auf Weiß noch zu erkennen sein
  const primary = readable(toRgb(hex), [WHITE], 1.4);
  const subtle = mix(primary, WHITE, 0.88);
  const secondaryBackground = mix(SURFACE_SECONDARY, primary, 0.06);
  return {
    primary: toHex(primary),
    hover: toHex(mix(primary, BLACK, 0.08)),
    pressed: toHex(mix(primary, BLACK, 0.18)),
    // Schrift und Symbole: AA (4.5:1) auf jedem Untergrund, auf dem sie vorkommen
    text: toHex(readable(primary, [WHITE, BACKGROUND, subtle], 4.5)),
    subtle: toHex(subtle),
    muted: toHex(mix(primary, WHITE, 0.7)),
    // Weiß, solange es gut lesbar ist, sonst dunkel (Gelb, Orange)
    onPrimary: contrast(WHITE, primary) >= 4 ? '#ffffff' : toHex(DARK),
    secondary: toHex(readable(mix(primary, TEXT_SECONDARY, 0.45), [secondaryBackground], 4.5)),
    secondaryBackground: toHex(secondaryBackground),
  };
}

const STORAGE_KEY = 'gepurzel.accent';

/** Farbschema setzen (null = Standard) und für den nächsten Start merken */
export function applyAccent(hex: string | null): void {
  const theme = deriveTheme(hex ?? DEFAULT_ACCENT);
  const style = document.documentElement.style;
  for (const key of Object.keys(ACCENT_TOKENS) as (keyof AccentTheme)[]) {
    style.setProperty(ACCENT_TOKENS[key], theme[key]);
  }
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
