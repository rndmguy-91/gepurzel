import {
  createElement,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type PointerEvent,
} from 'react';
import {
  ArrowUpIcon,
  ListBulletsIcon,
  ShoppingCartIcon,
  SquaresFourIcon,
  XIcon,
} from '@phosphor-icons/react';
import {
  canonicalName,
  isKnownArticle,
  parseShoppingInput,
  quantitySuggestions,
  searchCatalog,
  shoppingCategories,
  sortByStore,
  standardCategoryOrder,
  type ShoppingCategory,
  type ShoppingItemDto,
} from '@gepurzel/shared';
import { Navigate, useParams } from 'react-router';
import { EmptyState } from '../components/EmptyState';
import { FormError } from '../components/FormError';
import {
  useAddShoppingItem,
  useShopping,
  useShoppingArticles,
  useShoppingLists,
  useUpdateShoppingItem,
} from '../data/hooks';
import { articleIcon } from './articleIcons';
import { useSelectedStore } from './selectedStore';
import { StoreMenu } from './StoreMenu';

/** Zuletzt geöffnete Einkaufsliste dieses Geräts */
export const LAST_LIST_KEY = 'gepurzel.einkaufsliste';

/** Verhindert, dass ein Tipp auf einen Vorschlag das Eingabefeld verlässt: die Tastatur bleibt offen. */
const keepFocus = (event: PointerEvent) => event.preventDefault();

/** Icon des Artikels, sonst sein Anfangsbuchstabe, auf der Kategorienfarbe. */
export function ArticleBadge({ name }: { name: string }) {
  // createElement statt <Icon />: das Icon ist eine feste Komponente aus Phosphor, die nur
  // nachgeschlagen wird (die Lint-Regel würde sonst eine „neu erzeugte“ Komponente vermuten)
  const icon = articleIcon(name);
  return (
    <span className="shop-initial" aria-hidden>
      {icon ? createElement(icon) : name.charAt(0).toUpperCase()}
    </span>
  );
}

/** Zeile der Listenansicht: Icon/Buchstabe in Kategorienfarbe, Name, Menge rechts. */
export function ItemRow({ item, onClick }: { item: ShoppingItemDto; onClick: () => void }) {
  return (
    <li>
      <button
        type="button"
        className={item.done ? 'shop-row done' : 'shop-row'}
        data-category={item.category}
        onClick={onClick}
        aria-label={`${item.name}${item.quantity ? `, ${item.quantity}` : ''}${item.done ? ', wieder hinzufügen' : ', gekauft'}`}
      >
        <ArticleBadge name={item.name} />
        <span className="shop-row-name">{item.name}</span>
        {item.quantity && <span className="shop-row-quantity">{item.quantity}</span>}
      </button>
    </li>
  );
}

type ShoppingView = 'kacheln' | 'liste';
const VIEW_KEY = 'gepurzel.einkauf.ansicht';

/** Artikel als Kacheln oder als Liste, je nach gewählter Ansicht */
function Items({
  items,
  view,
  onItemClick,
}: {
  items: ShoppingItemDto[];
  view: ShoppingView;
  onItemClick: (item: ShoppingItemDto) => void;
}) {
  if (view === 'liste') {
    return (
      <ul className="shop-rows">
        {items.map((item) => (
          <ItemRow key={item.id} item={item} onClick={() => onItemClick(item)} />
        ))}
      </ul>
    );
  }
  return (
    <div className="shop-grid">
      {items.map((item) => (
        <ItemTile key={item.id} item={item} onClick={() => onItemClick(item)} />
      ))}
    </div>
  );
}

/** Kategorien, die man einem unbekannten Artikel geben kann („Sonstiges“ ist er schon). */
const pickableCategories = standardCategoryOrder.filter((c) => c !== 'other');

/** Kachel mit Kategorienfarbe, Icon oder Anfangsbuchstabe, Name und Menge. */
export function ItemTile({ item, onClick }: { item: ShoppingItemDto; onClick: () => void }) {
  return (
    <button
      type="button"
      className={item.done ? 'shop-tile done' : 'shop-tile'}
      data-category={item.category}
      title={shoppingCategories[item.category]}
      onClick={onClick}
      aria-label={`${item.name}${item.quantity ? `, ${item.quantity}` : ''}${item.done ? ', wieder hinzufügen' : ', gekauft'}`}
    >
      <ArticleBadge name={item.name} />
      <span className="shop-name">{item.name}</span>
      {item.quantity && <span className="shop-quantity">{item.quantity}</span>}
    </button>
  );
}

/**
 * Einkaufsliste wie in Bring: tippen, Enter, weitertippen – die Tastatur bleibt offen.
 * - Mengen direkt mitschreiben: „2 kg Kartoffeln“, „Milch 2 l“, „3x Joghurt“
 * - Vorschläge antippen fügt sofort hinzu
 * - Danach erscheinen passende Mengen für den gerade hinzugefügten Artikel (optional)
 * - Unbekannte Artikel merkt sich der Haushalt; einmal nach der Kategorie gefragt
 * Artikel stehen als farbige Kacheln in der Laufreihenfolge des gewählten Markts,
 * Antippen = gekauft.
 */
export function ShoppingPage() {
  const { listId } = useParams();
  const lists = useShoppingLists();
  // Für die Vorschau auf der Essen-Startseite: zuletzt geöffnete Liste
  useEffect(() => {
    if (listId) localStorage.setItem(LAST_LIST_KEY, listId);
  }, [listId]);
  const shopping = useShopping(listId);
  const add = useAddShoppingItem();
  const update = useUpdateShoppingItem();
  const own = useShoppingArticles().data;
  const { store } = useSelectedStore();
  const input = useRef<HTMLInputElement>(null);
  const [text, setText] = useState('');
  /** Zuletzt hinzugefügter Artikel: Rückfrage nach Menge (falls keine) und Kategorie (falls neu) */
  const [lastAdded, setLastAdded] = useState<{
    item: ShoppingItemDto;
    askQuantity: boolean;
    askCategory: boolean;
  } | null>(null);
  const [customQuantity, setCustomQuantity] = useState('');
  const [view, setView] = useState<ShoppingView>(() =>
    localStorage.getItem(VIEW_KEY) === 'liste' ? 'liste' : 'kacheln',
  );
  const changeView = (next: ShoppingView) => {
    localStorage.setItem(VIEW_KEY, next);
    setView(next);
  };

  const items = shopping.data ?? [];
  const open = items.filter((i) => !i.done);
  const recent = items.filter((i) => i.done);

  const parsed = parseShoppingInput(text);
  const suggestions = useMemo(
    () => (parsed.name.length >= 1 ? searchCatalog(parsed.name, 8, own) : []),
    [parsed.name, own],
  );

  function addItem(name: string, quantity: string | null) {
    const finalName = canonicalName(name.trim(), own);
    if (!finalName) return;
    const isNew = !isKnownArticle(finalName, own);
    setText('');
    setCustomQuantity('');
    add.mutate(
      { listId: listId!, name: finalName, quantity },
      {
        onSuccess: (item) => {
          const next = {
            item,
            askQuantity: !quantity,
            askCategory: isNew && item.category === 'other',
          };
          setLastAdded(next.askQuantity || next.askCategory ? next : null);
        },
      },
    );
    input.current?.focus();
  }

  /** Eine Rückfrage beantwortet; ist keine mehr offen, verschwindet das Feld */
  function answered(change: { askQuantity?: false; askCategory?: false }) {
    setLastAdded((current) => {
      if (!current) return null;
      const next = { ...current, ...change };
      return next.askQuantity || next.askCategory ? next : null;
    });
    input.current?.focus();
  }

  function setQuantity(quantity: string) {
    if (!lastAdded || !quantity.trim()) return;
    update.mutate({ id: lastAdded.item.id, input: { quantity: quantity.trim() } });
    setCustomQuantity('');
    answered({ askQuantity: false });
  }

  function setCategory(category: ShoppingCategory) {
    if (!lastAdded) return;
    update.mutate({ id: lastAdded.item.id, input: { category } });
    answered({ askCategory: false });
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!parsed.name) return;
    // Halbes Wort („Gurk“) → erster passender Vorschlag („Gurke“), sonst genau das Getippte
    const first = suggestions[0]?.name;
    const completes =
      first !== undefined &&
      first.toLowerCase().startsWith(parsed.name.toLowerCase()) &&
      !isKnownArticle(parsed.name, own);
    addItem(completes ? first : parsed.name, parsed.quantity);
  }

  // Eine durchgehende Kachelfläche in der Laufreihenfolge des gewählten Markts
  const sorted = sortByStore(open, store?.categoryOrder ?? standardCategoryOrder);
  const showQuestions = lastAdded !== null && !text;

  const showSuggestions = text.length > 0 && suggestions.length > 0;

  // Liste gelöscht oder falsche Adresse: zurück zur Übersicht der Listen
  if (lists.isSuccess && !lists.data.some((l) => l.id === listId)) {
    return <Navigate to="/essen/einkauf" replace />;
  }

  return (
    <div className="shopping has-composer">
      {/* Einstellungen dieser Liste: Ansicht links, Markt (Sortierung) rechts */}
      <div className="shop-toolbar">
        <div className="segmented" role="group" aria-label="Ansicht">
          <button
            type="button"
            aria-pressed={view === 'kacheln'}
            aria-label="Kacheln"
            onClick={() => changeView('kacheln')}
          >
            <SquaresFourIcon className="icon-md" aria-hidden />
          </button>
          <button
            type="button"
            aria-pressed={view === 'liste'}
            aria-label="Liste"
            onClick={() => changeView('liste')}
          >
            <ListBulletsIcon className="icon-md" aria-hidden />
          </button>
        </div>
        <StoreMenu />
      </div>

      {shopping.isSuccess && open.length === 0 && (
        <EmptyState icon={ShoppingCartIcon} title="Alles eingekauft">
          Tippe unten ein, was ihr braucht. Antippen eines Artikels hakt ihn ab.
        </EmptyState>
      )}

      {sorted.length > 0 && (
        <Items
          items={sorted}
          view={view}
          onItemClick={(item) => update.mutate({ id: item.id, input: { done: true } })}
        />
      )}

      {recent.length > 0 && (
        <details className="section shop-recent">
          <summary>Zuletzt gekauft ({recent.length})</summary>
          <Items
            items={recent}
            view={view}
            onItemClick={(item) =>
              add.mutate({ listId: item.listId, name: item.name, quantity: item.quantity })
            }
          />
        </details>
      )}

      {/* Eingabe fest unten wie die KI-Leiste; Vorschläge und Mengen erscheinen darüber */}
      <div className="composer">
        {(showSuggestions || showQuestions || add.error) && (
          <div className="composer-panel">
            {showSuggestions && (
              <div className="shop-suggestions" aria-label="Vorschläge, antippen fügt hinzu">
                {suggestions.map((s) => (
                  <button
                    key={s.name}
                    type="button"
                    className="shop-suggestion"
                    data-category={s.category}
                    onPointerDown={keepFocus}
                    onClick={() => addItem(s.name, parsed.quantity)}
                  >
                    <ArticleBadge name={s.name} />
                    {s.name}
                    {parsed.quantity && (
                      <span className="shop-suggestion-qty">{parsed.quantity}</span>
                    )}
                  </button>
                ))}
              </div>
            )}
            {showQuestions && lastAdded.askCategory && (
              <div className="shop-quantity-bar">
                <span className="shop-quantity-label">
                  <strong>{lastAdded.item.name}</strong> ist neu. In welche Kategorie?
                </span>
                <div className="chips scroll-row">
                  {pickableCategories.map((category) => (
                    <button
                      key={category}
                      type="button"
                      className="chip category-chip"
                      data-category={category}
                      onPointerDown={keepFocus}
                      onClick={() => setCategory(category)}
                    >
                      <span className="shop-swatch" aria-hidden />
                      {shoppingCategories[category]}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {showQuestions && lastAdded.askQuantity && (
              <div className="shop-quantity-bar">
                <span className="shop-quantity-label">
                  Menge für <strong>{lastAdded.item.name}</strong>?
                </span>
                <div className="chips">
                  {quantitySuggestions(lastAdded.item.name).map((q) => (
                    <button
                      key={q}
                      type="button"
                      className="chip"
                      onPointerDown={keepFocus}
                      onClick={() => setQuantity(q)}
                    >
                      {q}
                    </button>
                  ))}
                  <input
                    className="chip-input"
                    value={customQuantity}
                    onChange={(e) => setCustomQuantity(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        setQuantity(customQuantity);
                      }
                    }}
                    placeholder="Andere"
                    aria-label="Eigene Menge"
                    enterKeyHint="done"
                  />
                </div>
              </div>
            )}
            <FormError error={add.error} />
          </div>
        )}
        <form className="composer-input" onSubmit={onSubmit}>
          <input
            ref={input}
            type="text"
            className="composer-text"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              if (e.target.value) setLastAdded(null);
            }}
            placeholder="Was braucht ihr? z. B. 2 kg Kartoffeln"
            aria-label="Artikel, optional mit Menge"
            enterKeyHint="enter"
            autoComplete="off"
            autoCapitalize="sentences"
          />
          {text && (
            <button
              type="button"
              className="ai-icon-button"
              aria-label="Eingabe leeren"
              onPointerDown={keepFocus}
              onClick={() => setText('')}
            >
              <XIcon className="icon-sm" aria-hidden />
            </button>
          )}
          <button
            type="submit"
            className="ai-icon-button primary"
            aria-label="Hinzufügen"
            disabled={!parsed.name}
            onPointerDown={keepFocus}
          >
            <ArrowUpIcon className="icon-sm" weight="bold" aria-hidden />
          </button>
        </form>
      </div>
    </div>
  );
}
