/** Unterzeile unter der Überschrift: was der Eintrag gerade ist; null = noch nichts */
export function entryKind({
  isTask,
  slotCount,
  reminderCount,
}: {
  isTask: boolean;
  slotCount: number;
  /** eigenständige Erinnerungen, ohne die der Termine */
  reminderCount: number;
}): string | null {
  if (isTask) {
    if (slotCount === 0) return 'Aufgabe';
    return slotCount === 1 ? 'Aufgabe mit Termin' : `Aufgabe mit ${slotCount} Terminen`;
  }
  if (slotCount > 0) return slotCount === 1 ? 'Termin' : `${slotCount} Termine`;
  if (reminderCount > 0)
    return reminderCount === 1 ? 'Erinnerung' : `${reminderCount} Erinnerungen`;
  return null;
}
