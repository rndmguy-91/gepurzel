import { useState } from 'react';
import { CaretDownIcon, PencilSimpleIcon, PlusIcon, StorefrontIcon } from '@phosphor-icons/react';
import { Menu } from '../components/Menu';
import { selectStore, useSelectedStore } from './selectedStore';
import { StoreSheet } from './StoreSheet';

/**
 * Markt-Auswahl rechts neben den Chips von „Einkauf“: sortiert die Liste nach dessen
 * Laufreihenfolge. Der Stift hinter einem Markt öffnet seine Bearbeitung, darunter
 * lässt sich ein neuer Markt anlegen.
 */
export function StoreMenu() {
  const { stores, store } = useSelectedStore();
  /** null = Sheet zu, 'neu' = neuer Markt, sonst die ID des zu bearbeitenden Markts */
  const [editing, setEditing] = useState<string | null>(null);
  if (!store) return null;

  return (
    <>
      <Menu
        label={`Markt: ${store.name}`}
        triggerClassName="chip store-trigger"
        trigger={
          <>
            <StorefrontIcon className="icon-sm" aria-hidden />
            <span>{store.name}</span>
            <CaretDownIcon className="icon-sm" weight="bold" aria-hidden />
          </>
        }
        items={stores.map((s) => ({ value: s.id, label: s.name }))}
        value={store.id}
        onSelect={selectStore}
        itemAction={{
          icon: PencilSimpleIcon,
          label: (item) => `${item.label} bearbeiten`,
          onSelect: setEditing,
        }}
        actions={[{ label: 'Neuer Markt', icon: PlusIcon, onSelect: () => setEditing('neu') }]}
      />
      <StoreSheet
        open={editing !== null}
        store={stores.find((s) => s.id === editing)}
        canDelete={stores.length > 1}
        onClose={() => setEditing(null)}
      />
    </>
  );
}
