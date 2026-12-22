import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { CaretRightIcon, ListChecksIcon, PencilSimpleIcon, PlusIcon } from '@phosphor-icons/react';
import type { ShoppingListDto } from '@gepurzel/shared';
import { Field } from '../components/Field';
import { FormError } from '../components/FormError';
import { Sheet } from '../components/Sheet';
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
    <form className="sheet-form" autoComplete="off" onSubmit={onSubmit}>
      <Field
        label="Name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="z. B. Wocheneinkauf, Drogerie, Party"
        required
        maxLength={60}
        data-autofocus
      />
      <FormError error={save.error ?? remove.error} />
      <button type="submit" className="button block" disabled={save.isPending}>
        {list ? 'Speichern' : 'Liste anlegen'}
      </button>
      {list && canDelete && (
        <button
          type="button"
          className="button secondary block"
          disabled={remove.isPending}
          onClick={() => {
            const items = list.openCount > 0 ? ` mit ${openLabel(list.openCount)}` : '';
            if (window.confirm(`„${list.name}“${items} löschen?`)) {
              remove.mutate(list.id, { onSuccess: onDone });
            }
          }}
        >
          Liste löschen
        </button>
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
    <Sheet title={list ? 'Liste bearbeiten' : 'Neue Einkaufsliste'} open={open} onClose={onClose}>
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
    <div className="shopping-lists">
      <ul className="list">
        {all.map((list) => (
          <li key={list.id} className="list-row-with-action">
            <Link to={list.id} className="list-row overview-row">
              <ListChecksIcon className="icon-md" aria-hidden />
              <span className="overview-text">
                <strong>{list.name}</strong>
                <span>{openLabel(list.openCount)}</span>
              </span>
              <CaretRightIcon className="icon-sm" aria-hidden />
            </Link>
            <button
              type="button"
              className="menu-item-action"
              aria-label={`${list.name} bearbeiten`}
              onClick={() => setEditing(list.id)}
            >
              <PencilSimpleIcon className="icon-md" aria-hidden />
            </button>
          </li>
        ))}
      </ul>
      <button type="button" className="button secondary block" onClick={() => setEditing('neu')}>
        <PlusIcon className="icon-sm" weight="bold" aria-hidden />
        Neue Einkaufsliste
      </button>
      <ShoppingListSheet
        open={editing !== null}
        list={editedList}
        canDelete={all.length > 1}
        onClose={() => setEditing(null)}
      />
    </div>
  );
}
