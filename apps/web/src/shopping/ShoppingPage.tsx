import { useMemo, useRef, useState, type ComponentProps } from 'react';
import {
  ImageSquareIcon,
  ListBulletsIcon,
  ShoppingCartIcon,
  SquaresFourIcon,
} from '@phosphor-icons/react';
import {
  canonicalName,
  isKnownArticle,
  parseShoppingInput,
  profileFor,
  searchCatalog,
  shoppingCategories,
  shortQuantity,
  sortByStore,
  standardCategoryOrder,
  type ShoppingCategory,
  type ShoppingItemDto,
} from '@gepurzel/shared';
import { Navigate, useParams } from 'react-router';
import { Composer, keepFocus } from '../components/Composer';
import { EmptyState } from '../components/EmptyState';
import { FormError } from '../components/FormError';
import { ListGroup, ListRow } from '../components/List';
import {
  useAddShoppingItem,
  useCatalog,
  useShopping,
  useShoppingArticles,
  useShoppingLists,
  useUpdateShoppingItem,
} from '../data/hooks';
import { ArticleBadge, ArticleIcon } from './ArticleIcon';
import { IconPicker } from './IconPicker';
import { QuantityPanel } from './QuantityPanel';
import { useSelectedStore } from './selectedStore';
import { StoreMenu } from './StoreMenu';

const itemLabel = (item: ShoppingItemDto) =>
  `${item.name}${item.quantity ? `, ${item.quantity}` : ''}${item.done ? ', wieder hinzufügen' : ', gekauft'}`;

/** Zeile der Listenansicht: Icon/Buchstabe in Kategorienfarbe, Name, Menge rechts. */
export function ItemRow({ item, onClick }: { item: ShoppingItemDto; onClick: () => void }) {
  return (
    <li>
      <ListRow
        done={item.done}
        data-category={item.category}
        leading={<ArticleBadge name={item.name} icon={item.icon} />}
        leadingSize="badge"
        label={item.name}
        value={item.quantity}
        chevron={false}
        onClick={onClick}
        aria-label={itemLabel(item)}
      />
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
      <ListGroup as="ul">
        {items.map((item) => (
          <ItemRow key={item.id} item={item} onClick={() => onItemClick(item)} />
        ))}
      </ListGroup>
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

/** Kachel in Kategorienfarbe: oben das Icon, darunter der Name und die Menge als kleine Box. */
function ArticleTile({
  article,
  quantity = null,
  className = '',
  ...button
}: {
  article: Pick<ShoppingItemDto, 'name' | 'icon' | 'category'>;
  quantity?: string | null;
} & ComponentProps<'button'>) {
  return (
    <button
      type="button"
      className={`shop-tile ${className}`.trim()}
      data-category={article.category}
      title={shoppingCategories[article.category]}
      {...button}
    >
      <span className="shop-icon" aria-hidden>
        <ArticleIcon name={article.name} icon={article.icon} large />
      </span>
      <span className="shop-text">
        <span className="shop-name">{article.name}</span>
        {quantity && <span className="shop-quantity">{shortQuantity(quantity)}</span>}
      </span>
    </button>
  );
}

function ItemTile({ item, onClick }: { item: ShoppingItemDto; onClick: () => void }) {
  return (
    <ArticleTile
      article={item}
      quantity={item.quantity}
      className={item.done ? 'done' : undefined}
      onClick={onClick}
      aria-label={itemLabel(item)}
    />
  );
}

/** Bis zu so vielen Vorschlägen reicht eine Zeile, darüber werden es zwei */
const SUGGESTIONS_PER_ROW = 4;

/**
 * Einkaufsliste wie in Bring: tippen, Enter, weitertippen – die Tastatur bleibt offen.
 * - Mengen direkt mitschreiben: „2 kg Kartoffeln“, „Milch 2 l“, „3x Joghurt“
 * - Vorschläge antippen fügt sofort hinzu
 * - Danach erscheint die Mengenleiste für den gerade hinzugefügten Artikel (optional)
 * - Unbekannte Artikel merkt sich der Haushalt; einmal nach der Kategorie gefragt
 * Artikel stehen als Kacheln in der Laufreihenfolge des gewählten Markts,
 * Antippen = gekauft.
 */
export function ShoppingPage() {
  const { listId } = useParams();
  const lists = useShoppingLists();
  const shopping = useShopping(listId);
  const add = useAddShoppingItem();
  const update = useUpdateShoppingItem();
  const own = useShoppingArticles().data;
  const catalog = useCatalog();
  const { store } = useSelectedStore();
  const input = useRef<HTMLInputElement>(null);
  const [text, setText] = useState('');
  /** Zuletzt hinzugefügter Artikel: Rückfrage nach Menge (falls keine) und Kategorie (falls neu) */
  const [lastAdded, setLastAdded] = useState<{
    item: ShoppingItemDto;
    askQuantity: boolean;
    askCategory: boolean;
  } | null>(null);
  const [pickingIcon, setPickingIcon] = useState(false);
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
    () => (parsed.name.length >= 1 ? searchCatalog(parsed.name, catalog, 16, own) : []),
    [parsed.name, catalog, own],
  );

  function addItem(name: string, quantity: string | null) {
    const finalName = canonicalName(name.trim(), catalog, own);
    if (!finalName) return;
    const isNew = !isKnownArticle(finalName, catalog, own);
    setText('');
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
    if (!lastAdded) return;
    update.mutate({ id: lastAdded.item.id, input: { quantity } });
    answered({ askQuantity: false });
  }

  function setCategory(category: ShoppingCategory) {
    if (!lastAdded) return;
    update.mutate({ id: lastAdded.item.id, input: { category } });
    answered({ askCategory: false });
  }

  function setIcon(icon: string) {
    if (!lastAdded) return;
    update.mutate({ id: lastAdded.item.id, input: { icon } });
    setLastAdded({ ...lastAdded, item: { ...lastAdded.item, icon } });
    setPickingIcon(false);
  }

  function submitText() {
    if (!parsed.name) return;
    // Halbes Wort („Gurk“) → erster passender Vorschlag („Gurke“), sonst genau das Getippte
    const first = suggestions[0];
    const completes = first?.completes && !isKnownArticle(parsed.name, catalog, own);
    addItem(completes ? first.name : parsed.name, parsed.quantity);
  }

  // Eine durchgehende Kachelfläche in der Laufreihenfolge des gewählten Markts
  const sorted = sortByStore(open, store?.categoryOrder ?? standardCategoryOrder);
  const showQuestions = lastAdded !== null && !text;

  // Artikel, die der Katalog nicht kennt, bekommen auf Wunsch ein eigenes Icon
  const iconButton = lastAdded && catalog.spelling(lastAdded.item.name) === undefined && (
    <button
      type="button"
      className={lastAdded.item.icon ? 'chip selected' : 'chip'}
      onPointerDown={keepFocus}
      onClick={() => setPickingIcon(true)}
    >
      <span className="chip-icon" aria-hidden>
        {lastAdded.item.icon ? (
          <ArticleIcon name={lastAdded.item.name} icon={lastAdded.item.icon} />
        ) : (
          <ImageSquareIcon />
        )}
      </span>
      Icon
    </button>
  );

  const showSuggestions = text.length > 0 && suggestions.length > 0;

  // Liste gelöscht oder falsche Adresse: zurück zur Übersicht der Listen
  if (lists.isSuccess && !lists.data.some((l) => l.id === listId)) {
    return <Navigate to="/haushalt/einkauf" replace />;
  }

  return (
    <div className="page-content has-composer">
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
        <details className="section">
          <summary className="text-button">Zuletzt gekauft ({recent.length})</summary>
          <Items
            items={recent}
            view={view}
            onItemClick={(item) =>
              add.mutate({ listId: item.listId, name: item.name, quantity: item.quantity })
            }
          />
        </details>
      )}

      {/* Eingabe fest unten im Stil der KI-Eingabe; Vorschläge und Mengen erscheinen darüber */}
      <Composer
        inputRef={input}
        value={text}
        onChange={(value) => {
          setText(value);
          if (value) setLastAdded(null);
        }}
        onSubmit={submitText}
        canSubmit={Boolean(parsed.name)}
        placeholder="Was braucht ihr? z. B. 2 kg Kartoffeln"
        label="Artikel, optional mit Menge"
        panel={
          (showSuggestions || showQuestions || add.error) && (
            <>
              {showSuggestions && (
                <div
                  className={
                    suggestions.length > SUGGESTIONS_PER_ROW
                      ? 'suggestion-tiles two-rows'
                      : 'suggestion-tiles'
                  }
                  // Bei jeder neuen Eingabe wieder am Anfang beginnen
                  key={parsed.name}
                  role="group"
                  aria-label="Vorschläge, antippen fügt hinzu"
                >
                  {suggestions.map((s) => (
                    <ArticleTile
                      key={s.name}
                      article={s}
                      onPointerDown={keepFocus}
                      onClick={() => addItem(s.name, parsed.quantity)}
                    />
                  ))}
                </div>
              )}
              {showQuestions && lastAdded.askCategory && (
                <div className="composer-question">
                  <span>
                    <strong>{lastAdded.item.name}</strong> ist neu. In welche Kategorie?
                  </span>
                  <div className="chips scroll-row">
                    {!lastAdded.askQuantity && iconButton}
                    {pickableCategories.map((category) => (
                      <button
                        key={category}
                        type="button"
                        className="chip"
                        data-category={category}
                        onPointerDown={keepFocus}
                        onClick={() => setCategory(category)}
                      >
                        <span className="color-dot" aria-hidden />
                        {shoppingCategories[category]}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {showQuestions && lastAdded.askQuantity && (
                <QuantityPanel
                  key={lastAdded.item.id}
                  name={lastAdded.item.name}
                  profile={profileFor(lastAdded.item.name, catalog)}
                  leading={iconButton}
                  onPick={setQuantity}
                  onSkip={() => answered({ askQuantity: false })}
                />
              )}
              <FormError error={add.error} />
            </>
          )
        }
      />
      {lastAdded && (
        <IconPicker
          name={lastAdded.item.name}
          current={lastAdded.item.icon}
          catalog={catalog}
          open={pickingIcon}
          onPick={setIcon}
          onClose={() => setPickingIcon(false)}
        />
      )}
    </div>
  );
}
