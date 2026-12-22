/** Grundwerte, die mehrere Module brauchen (ohne gegenseitige Importe) */

/** Farben für Markierungen, z. B. Mülltonnen. Die Anzeige kommt aus den Design-Tokens. */
export const todoColors = ['yellow', 'green', 'brown', 'blue', 'black', 'red'] as const;
export type TodoColor = (typeof todoColors)[number];

export const todoColorLabels: Record<TodoColor, string> = {
  yellow: 'Gelb (Gelbe Tonne)',
  green: 'Grün (Papier/Glas)',
  brown: 'Braun (Bio)',
  blue: 'Blau (Papier)',
  black: 'Schwarz (Restmüll)',
  red: 'Rot (Wichtig)',
};

export const MINUTES_PER_DAY = 24 * 60;
