import { useSyncExternalStore } from 'react';
import type { ShoppingStoreDto } from '@gepurzel/shared';
import { useStores } from '../data/hooks';

const KEY = 'gepurzel.markt';
const EVENT = 'gepurzel:markt';

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  window.addEventListener('storage', onChange);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener('storage', onChange);
  };
}

export function selectStore(id: string) {
  localStorage.setItem(KEY, id);
  window.dispatchEvent(new Event(EVENT));
}

/**
 * Gewählter Markt dieses Geräts (jede Person kauft mal woanders ein).
 * Ohne Auswahl oder wenn der Markt gelöscht wurde: der erste Markt („Standard“).
 */
export function useSelectedStore(): {
  stores: ShoppingStoreDto[];
  store: ShoppingStoreDto | undefined;
} {
  const stores = useStores().data ?? [];
  const id = useSyncExternalStore(subscribe, () => localStorage.getItem(KEY));
  return { stores, store: stores.find((s) => s.id === id) ?? stores[0] };
}
