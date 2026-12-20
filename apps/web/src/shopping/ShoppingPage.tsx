import { useMemo, useState, type FormEvent } from 'react';
import { ShoppingCartIcon, XIcon } from '@phosphor-icons/react';
import {
  categorize,
  quantitySuggestions,
  searchCatalog,
  shoppingCategories,
  shoppingCategoryIds,
  type ShoppingItemDto,
} from '@gepurzel/shared';
import { EmptyState } from '../components/EmptyState';
import { FormError } from '../components/FormError';
import { useAddShoppingItem, useShopping, useUpdateShoppingItem } from '../data/hooks';

/** Kachel mit Kategorienfarbe, Anfangsbuchstabe, Name und Menge. */
function ItemTile({ item, onClick }: { item: ShoppingItemDto; onClick: () => void }) {
  return (
    <button
      type="button"
      className={item.done ? 'shop-tile done' : 'shop-tile'}
      data-category={item.category}
      title={shoppingCategories[item.category]}
      onClick={onClick}
      aria-label={`${item.name}${item.quantity ? `, ${item.quantity}` : ''}${item.done ? ', wieder hinzufügen' : ', gekauft'}`}
    >
      <span className="shop-initial" aria-hidden>
        {item.name.charAt(0).toUpperCase()}
      </span>
      <span className="shop-name">{item.name}</span>
      {item.quantity && <span className="shop-quantity">{item.quantity}</span>}
    </button>
  );
}

/**
 * Einkaufsliste: Eingabe mit Vorschlägen, darunter passende Mengen,
 * Artikel als farbige Kacheln nach Kategorie. Antippen = gekauft.
 */
export function ShoppingPage() {
  const shopping = useShopping();
  const add = useAddShoppingItem();
  const update = useUpdateShoppingItem();
  const [text, setText] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  const [quantity, setQuantity] = useState('');

  const items = shopping.data ?? [];
  const open = items.filter((i) => !i.done);
  const recent = items.filter((i) => i.done);

  const suggestions = useMemo(() => {
    const query = text.trim();
    if (!query || selected) return [];
    const matches = searchCatalog(query, 6).map((e) => e.name);
    const exact = matches.some((m) => m.toLowerCase() === query.toLowerCase());
    // Katalogtreffer zuerst, der eigene Text als letzte Möglichkeit
    return exact ? matches : [...matches.slice(0, 5), query];
  }, [text, selected]);

  const name = selected ?? text.trim();
  const quantities = name ? quantitySuggestions(name) : [];

  function reset() {
    setText('');
    setSelected(null);
    setQuantity('');
  }

  function submit(chosenQuantity?: string) {
    if (!name) return;
    add.mutate(
      { name, quantity: (chosenQuantity ?? quantity).trim() || null },
      { onSuccess: reset },
    );
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!selected && suggestions.length > 0 && text.trim()) {
      setSelected(text.trim());
      return;
    }
    submit();
  }

  // Eine durchgehende Kachelfläche, nach Kategorie sortiert (Reihenfolge eines typischen Einkaufs).
  // Die Farben zeigen die Kategorie, so bleibt die Liste kompakt.
  const order = (category: string) => shoppingCategoryIds.indexOf(category as never);
  const sorted = [...open].sort((a, b) => order(a.category) - order(b.category));

  return (
    <div className="shopping">
      <form className="shop-entry card" onSubmit={onSubmit}>
        <div className="shop-input-row">
          <input
            type="text"
            value={selected ?? text}
            onChange={(e) => {
              setSelected(null);
              setText(e.target.value);
            }}
            placeholder="Was braucht ihr?"
            aria-label="Artikel"
            enterKeyHint="done"
            autoComplete="off"
          />
          {(text || selected) && (
            <button
              type="button"
              className="icon-plain"
              aria-label="Eingabe leeren"
              onClick={reset}
            >
              <XIcon className="icon-sm" aria-hidden />
            </button>
          )}
        </div>

        {suggestions.length > 0 && (
          <div className="shop-suggestions" role="listbox" aria-label="Vorschläge">
            {suggestions.map((s) => (
              <button
                key={s}
                type="button"
                role="option"
                aria-selected={false}
                className="shop-suggestion"
                data-category={categorize(s)}
                onClick={() => setSelected(s)}
              >
                <span className="shop-initial" aria-hidden>
                  {s.charAt(0).toUpperCase()}
                </span>
                {s}
              </button>
            ))}
          </div>
        )}

        {selected && (
          <div className="shop-quantity-bar">
            <span className="shop-quantity-label">
              Menge für <strong>{selected}</strong>
            </span>
            <div className="chips">
              {quantities.map((q) => (
                <button key={q} type="button" className="chip" onClick={() => submit(q)}>
                  {q}
                </button>
              ))}
              <input
                className="chip-input"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                placeholder="Andere"
                aria-label="Eigene Menge"
              />
            </div>
            <button type="submit" className="button block" disabled={add.isPending}>
              {quantity.trim() ? `${quantity.trim()} hinzufügen` : 'Ohne Menge hinzufügen'}
            </button>
          </div>
        )}
        <FormError error={add.error} />
      </form>

      {shopping.isSuccess && open.length === 0 && (
        <EmptyState icon={ShoppingCartIcon} title="Alles eingekauft">
          Tippe oben ein, was ihr braucht. Antippen einer Kachel hakt sie ab.
        </EmptyState>
      )}

      {sorted.length > 0 && (
        <div className="shop-grid">
          {sorted.map((item) => (
            <ItemTile
              key={item.id}
              item={item}
              onClick={() => update.mutate({ id: item.id, input: { done: true } })}
            />
          ))}
        </div>
      )}

      {recent.length > 0 && (
        <details className="section shop-recent">
          <summary>Zuletzt gekauft ({recent.length})</summary>
          <div className="shop-grid">
            {recent.map((item) => (
              <ItemTile
                key={item.id}
                item={item}
                onClick={() => add.mutate({ name: item.name, quantity: item.quantity })}
              />
            ))}
          </div>
        </details>
      )}
    </div>
  );
}
