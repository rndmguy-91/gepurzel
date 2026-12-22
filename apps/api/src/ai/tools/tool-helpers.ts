import { z } from 'zod';
import { shiftDay, zonedDay, type Member } from '@gepurzel/shared';
import { ToolError, type ToolContext } from './tool.types';

/* Parameter-Bausteine. Die Beschreibung sagt dem Modell das Format; geprüft wird hier. */
export const dayParam = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Datum als YYYY-MM-DD')
  .describe('Kalendertag im Format YYYY-MM-DD (lokale Zeit des Haushalts)');
export const timeParam = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Uhrzeit als HH:MM')
  .describe('Uhrzeit HH:MM (24 Stunden, lokal)');
export const peopleParam = z
  .array(z.string().trim().min(1).max(80))
  .max(20)
  .describe(
    'Personen nach Namen, wie in der Mitgliederliste. "ich" = die fragende Person, "alle" = der ganze Haushalt. null = nicht angegeben.',
  );
export const idParam = (what: string) => z.uuid(`Ungültige ${what}-ID`).describe(`ID ${what}`);

/** HH:MM → Minuten ab 0 Uhr */
export function minuteOf(time: string): number {
  const [h, m] = time.split(':').map(Number) as [number, number];
  return h * 60 + m;
}

/** Minuten ab 0 Uhr → HH:MM */
export function timeOf(minute: number): string {
  return `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;
}

export const today = (ctx: ToolContext) => zonedDay(ctx.now, ctx.timeZone);
export const addDays = shiftDay;

const SELF = new Set(['ich', 'mich', 'mir', 'me', 'myself', 'selbst']);
const ALL = new Set(['alle', 'beide', 'uns', 'wir', 'uns beide', 'alle im haushalt', 'everyone']);

const normalize = (s: string) => s.trim().toLocaleLowerCase('de');

/**
 * Namen aus der Anfrage → Personen des Haushalts. Unklare oder unbekannte Namen werden nicht
 * geraten: das Modell bekommt eine Rückfrage zurück.
 */
export function resolvePeople(names: string[] | null, ctx: ToolContext): Member[] | null {
  if (!names || names.length === 0) return null;
  const found = new Map<string, Member>();
  for (const raw of names) {
    const name = normalize(raw);
    if (SELF.has(name)) {
      const me = ctx.members.find((m) => m.id === ctx.userId);
      if (me) found.set(me.id, me);
      continue;
    }
    if (ALL.has(name)) {
      ctx.members.forEach((m) => found.set(m.id, m));
      continue;
    }
    const matches = ctx.members.filter((m) => {
      const display = normalize(m.displayName);
      return (
        display === name ||
        display.split(/\s+/)[0] === name ||
        display.startsWith(name) ||
        normalize(m.email.split('@')[0] ?? '') === name
      );
    });
    if (matches.length === 0) {
      throw new ToolError(
        `Im Haushalt gibt es niemanden namens „${raw}“. Mitglieder: ${ctx.members.map((m) => m.displayName).join(', ')}.`,
      );
    }
    if (matches.length > 1) {
      throw new ToolError(
        `„${raw}“ ist nicht eindeutig: ${matches.map((m) => m.displayName).join(', ')}. Bitte nachfragen.`,
      );
    }
    found.set(matches[0]!.id, matches[0]!);
  }
  return [...found.values()];
}

/** IDs → Namen, für kompakte Ergebnisse an das Modell */
export function namesOf(ids: string[], ctx: ToolContext): string[] {
  if (ids.length === 0) return ['alle'];
  return ids.map((id) => ctx.members.find((m) => m.id === id)?.displayName ?? 'unbekannt');
}
