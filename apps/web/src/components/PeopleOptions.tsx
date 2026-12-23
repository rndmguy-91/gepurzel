import type { Member } from '@gepurzel/shared';
import { Avatar } from './Avatar';
import { ListGroup, OptionRow } from './List';

/** Personen wählen, überall gleich (Eintrag, Projekt, Erinnerung): „Alle“ oder einzelne */
export function PeopleOptions({
  label,
  members,
  value,
  onChange,
}: {
  label: string;
  members: Member[] | undefined;
  /** leer = alle */
  value: string[];
  onChange: (ids: string[]) => void;
}) {
  const toggle = (id: string) =>
    onChange(value.includes(id) ? value.filter((i) => i !== id) : [...value, id]);
  return (
    <ListGroup role="group" aria-label={label} even>
      <OptionRow multiple label="Alle" selected={value.length === 0} onClick={() => onChange([])} />
      {members?.map((m) => (
        <OptionRow
          key={m.id}
          multiple
          label={m.displayName}
          leading={<Avatar name={m.displayName} emoji={m.emoji} size="sm" />}
          leadingSize="avatar"
          selected={value.includes(m.id)}
          onClick={() => toggle(m.id)}
        />
      ))}
    </ListGroup>
  );
}
