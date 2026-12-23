function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  const first = parts[0]![0]!;
  const last = parts.length > 1 ? parts.at(-1)![0]! : '';
  return (first + last).toUpperCase();
}

/**
 * Runder Avatar einer Person: ihr selbst gewähltes Emoji, sonst die Initialen.
 * `size="sm"` für Listen (z. B. Mitglieder), `"xs"` für Personen an Terminen und Aufgaben.
 */
export function Avatar({
  name,
  emoji,
  size = 'md',
}: {
  name: string;
  emoji?: string | null;
  size?: 'xs' | 'sm' | 'md';
}) {
  const className = ['avatar', size !== 'md' && `avatar-${size}`, emoji && 'avatar-emoji']
    .filter(Boolean)
    .join(' ');
  return (
    <span className={className} aria-hidden>
      {emoji ?? initials(name)}
    </span>
  );
}

/**
 * Beteiligte bzw. zuständige Personen als überlappende Avatare, überall gleich: Aufgaben,
 * Termine, Projekte, Startseite und Dialog. Die Namen sind für Screenreader hinterlegt.
 * Leere Liste = alle im Haushalt (so speichern Aufgaben „für alle“).
 */
export function AvatarStack({
  personIds,
  members,
  max = 3,
  size = 'xs',
}: {
  personIds: string[];
  members: { id: string; displayName: string; emoji: string | null }[] | undefined;
  /** So viele Avatare, weitere als „+2“ */
  max?: number;
  /** `xs` in Listen und im Kalender, `sm` in Einstellungszeilen („Für wen?“) */
  size?: 'xs' | 'sm';
}) {
  if (!members?.length) return null;
  const people = personIds.length === 0 ? members : members.filter((m) => personIds.includes(m.id));
  if (people.length === 0) return null;
  const shown = people.slice(0, max);
  const label = people.map((p) => p.displayName).join(', ');
  return (
    <span
      className={`avatar-stack avatar-stack-${size}`}
      role="img"
      aria-label={label}
      title={label}
    >
      {shown.map((p) => (
        <Avatar key={p.id} name={p.displayName} emoji={p.emoji} size={size} />
      ))}
      {people.length > shown.length && (
        <span className={`avatar avatar-${size} avatar-more`}>+{people.length - shown.length}</span>
      )}
    </span>
  );
}
