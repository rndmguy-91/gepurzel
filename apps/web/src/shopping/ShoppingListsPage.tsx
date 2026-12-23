import { useState, type FormEvent } from 'react';
import { ListChecksIcon, PencilSimpleIcon, PlusIcon } from '@phosphor-icons/react';
import type { ShoppingListDto } from '@gepurzel/shared';
import { FormError } from '../components/FormError';
import { ActionRow, ListGroup, ListRow } from '../components/List';
import { EntryHeader, Sheet } from '../components/Sheet';
import { TitleInput } from '../components/TitleInput';
import { useDeleteShoppingList, useSaveShoppingList, useShoppingLists } from '../data/hooks';

function openLabel(count: number): string {
  if (count === 0) return 'Alles eingekauft';
  return count === 1 ? '1 Artikel offen' : `${count} Artikel offen`;
}

function ListForm({
  list,
  canDelete,
  onDone,
  onCreated,
}: {
  list: ShoppingListDto | undefined;
  canDelete: boolean;
  onDone: () => void;
  onCreated?: (list: ShoppingListDto) => void;
}) {
  const save = useSaveShoppingList();
  const remove = useDeleteShoppingList();
  const [name, setName] = useState(list?.name ?? '');

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    save.mutate(
      { id: list?.id, input: { name } },
      {
        onSuccess: (saved) => {
          onDone();
          if (!list) onCreated?.(saved);
        },
      },
    );
  }

  return (
    <form autoComplete="off" onSubmit={onSubmit}>
      <EntryHeader
        title={list ? 'Liste bearbeiten' : 'Neue Einkaufsliste'}
        saveLabel={list ? 'Speichern' : 'Liste anlegen'}
        disabled={save.isPending}
        onClose={onDone}
      />
      <ListGroup>
        <TitleInput
          label="Name"
          placeholder="z. B. Wocheneinkauf"
          value={name}
          onChange={setName}
          autoFocus
          maxLength={60}
        />
      </ListGroup>
      <FormError error={save.error ?? remove.error} />
      {list && canDelete && (
        <ListGroup>
          <ActionRow
            centered
            disabled={remove.isPending}
            onClick={() => {
              const items = list.openCount > 0 ? ` mit ${openLabel(list.openCount)}` : '';
              if (window.confirm(`„${list.name}“${items} löschen?`)) {
                remove.mutate(list.id, { onSuccess: onDone });
              }
            }}
          >
            Liste löschen
          </ActionRow>
        </ListGroup>
      )}
    </form>
  );
}

/** Einkaufsliste anlegen (list undefined) oder umbenennen/löschen. */
export function ShoppingListSheet({
  open,
  list,
  canDelete,
  onClose,
  onCreated,
}: {
  open: boolean;
  list: ShoppingListDto | undefined;
  canDelete: boolean;
  onClose: () => void;
  onCreated?: (list: ShoppingListDto) => void;
}) {
  return (
    <Sheet
      title={list ? 'Liste bearbeiten' : 'Neue Einkaufsliste'}
      open={open}
      onClose={onClose}
      ownHeader
    >
      <ListForm
        key={list?.id ?? 'neu'}
        list={list}
        canDelete={canDelete}
        onDone={onClose}
        onCreated={onCreated}
      />
    </Sheet>
  );
}

/**
 * Einkauf: zuerst die Einkaufslisten des Haushalts. Antippen öffnet eine Liste,
 * der Stift benennt sie um oder löscht sie, darunter kommt eine neue Liste dazu.
 */
export function ShoppingListsPage() {
  const lists = useShoppingLists();
  /** null = Sheet zu, 'neu' = neue Liste, sonst die ID der Liste */
  const [editing, setEditing] = useState<string | null>(null);
  const all = lists.data ?? [];
  const editedList = all.find((l) => l.id === editing);

  return (
    <>
      <ListGroup as="ul">
        {all.map((list) => (
          <li key={list.id}>
            <ListRow
              to={list.id}
              icon={ListChecksIcon}
              label={list.name}
              detail={openLabel(list.openCount)}
              actions={
                <button
                  type="button"
                  className="icon-button"
                  aria-label={`${list.name} bearbeiten`}
                  onClick={() => setEditing(list.id)}
                >
                  <PencilSimpleIcon className="icon-sm" aria-hidden />
                </button>
              }
            />
          </li>
        ))}
        <li>
          <ActionRow icon={PlusIcon} onClick={() => setEditing('neu')}>
            Neue Einkaufsliste
          </ActionRow>
        </li>
      </ListGroup>
      <ShoppingListSheet
        open={editing !== null}
        list={editedList}
        canDelete={all.length > 1}
        onClose={() => setEditing(null)}
      />
    </>
  );
}
