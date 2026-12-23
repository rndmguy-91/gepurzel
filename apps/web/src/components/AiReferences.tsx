import {
  BellIcon,
  BookOpenIcon,
  CalendarBlankIcon,
  CheckCircleIcon,
  ListChecksIcon,
  ShoppingCartIcon,
  type Icon,
} from '@phosphor-icons/react';
import type { AiReference, AiResolvedReference, Member } from '@gepurzel/shared';
import { useAiReferences, useMembers } from '../data/hooks';
import { ListGroup, ListRow } from './List';
import { describeReference } from '../lib/aiReferences';

const ICONS: Record<AiReference['type'], Icon> = {
  task: CheckCircleIcon,
  event: CalendarBlankIcon,
  reminder: BellIcon,
  shopping_list: ListChecksIcon,
  shopping_item: ShoppingCartIcon,
  recipe: BookOpenIcon,
};

function ReferenceRow({
  reference,
  resolved,
  members,
  onOpen,
}: {
  reference: AiReference;
  resolved: AiResolvedReference | undefined;
  members: Member[] | undefined;
  onOpen: (resolved: AiResolvedReference) => void;
}) {
  const view = describeReference(reference, resolved, members ?? []);
  return (
    <ListRow
      icon={ICONS[reference.type]}
      label={view.title}
      detail={
        <>
          <span className="reference-action">{view.action}</span>
          <span>{view.available ? view.detail : 'Nicht mehr verfügbar'}</span>
        </>
      }
      chevron={view.available}
      disabled={!view.available}
      onClick={() => resolved && onOpen(resolved)}
    />
  );
}

/**
 * Was die KI wirklich angelegt oder geändert hat, zum direkten Öffnen. Die Angaben kommen vom
 * Server (Typ und Kennung aus der ausgeführten Aktion, Inhalt aus der Datenbank), nie aus dem
 * Text der KI. Sie frischen sich auf, wenn man aus einem Objekt in den Chat zurückkehrt.
 */
export function AiReferences({
  references,
  resolved,
  receivedAt,
  onOpen,
}: {
  references: AiReference[];
  /** Stand bei der Antwort */
  resolved: AiResolvedReference[];
  receivedAt: number;
  onOpen: (resolved: AiResolvedReference) => void;
}) {
  const members = useMembers();
  const current = useAiReferences(references, resolved, receivedAt);
  return (
    <ListGroup className="nested" role="group" aria-label="Angelegt oder geändert">
      {references.map((reference, i) => (
        <ReferenceRow
          key={`${reference.type}:${reference.id}`}
          reference={reference}
          resolved={current.data[i]}
          members={members.data}
          onOpen={onOpen}
        />
      ))}
    </ListGroup>
  );
}
