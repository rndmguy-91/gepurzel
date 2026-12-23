import { useEffect, useState } from 'react';
import {
  BookOpenIcon,
  CalendarDotsIcon,
  CookingPotIcon,
  DotsThreeIcon,
  HouseSimpleIcon,
  ListChecksIcon,
  PlusIcon,
  ShoppingCartIcon,
} from '@phosphor-icons/react';
import { Navigate, Outlet, useLocation, useNavigate } from 'react-router';
import { sortByStore, standardCategoryOrder } from '@gepurzel/shared';
import { addButtonClass } from '../components/AddButton';
import type { ChipNode } from '../components/ChipNav';
import { EmptyState } from '../components/EmptyState';
import { ListGroup, ListRow } from '../components/List';
import { Menu } from '../components/Menu';
import { PageToolbar } from '../components/PageToolbar';
import { Section, SectionAction } from '../components/Section';
import { useShopping, useShoppingLists } from '../data/hooks';
import { useSelectedStore } from '../shopping/selectedStore';
import { ShoppingListSheet } from '../shopping/ShoppingListsPage';
import { ItemTile, LAST_LIST_KEY } from '../shopping/ShoppingPage';

const SECTIONS: ChipNode[] = [
  { value: 'einkauf', label: 'Einkaufen' },
  { value: 'rezepte', label: 'Rezepte' },
  { value: 'wochenplan', label: 'Wochenplan' },
];

const STORAGE_KEY = 'gepurzel.haushalt';

function remember(path: string[]) {
  localStorage.setItem(STORAGE_KEY, path.join('/') || 'uebersicht');
}

/**
 * Bereich „Haushalt“: oben die Unterseiten (Einkaufen, Rezepte, Wochenplan) als Chip-Reihe und rechts das Plus (ohne sichtbare
 * Überschrift, der Tab unten zeigt schon, wo man ist).
 * Der Tab öffnet wieder die zuletzt genutzte Unterseite (oder die Übersicht).
 */
export function HouseholdPage() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const path = pathname
    .replace(/^\/haushalt\/?/, '')
    .split('/')
    .filter(Boolean);

  const current = path.join('/');
  useEffect(() => remember(current ? current.split('/') : []), [current]);
  const [creatingList, setCreatingList] = useState(false);

  // Einkaufslisten als nächste Ebene: Haushalt › Einkaufen › Wocheneinkauf
  const lists = useShoppingLists().data ?? [];
  const sections = SECTIONS.map((section) =>
    section.value === 'einkauf'
      ? { ...section, children: lists.map((l) => ({ value: l.id, label: l.name })) }
      : section,
  );

  return (
    <main className="page">
      <PageToolbar
        title="Haushalt"
        icon={HouseSimpleIcon}
        items={sections}
        path={path}
        onNavigate={(next) => {
          // vorher merken: /haushalt leitet sonst sofort wieder auf die letzte Unterseite um
          remember(next);
          void navigate(['/haushalt', ...next].join('/'));
        }}
        action={
          <Menu
            label="Neu anlegen"
            triggerClassName={addButtonClass}
            trigger={<PlusIcon className="icon-sm" weight="bold" aria-hidden />}
            actions={[
              {
                label: 'Neue Einkaufsliste',
                icon: ListChecksIcon,
                onSelect: () => setCreatingList(true),
              },
              {
                label: 'Neues Rezept',
                icon: BookOpenIcon,
                onSelect: () => undefined,
                disabled: true,
                hint: 'Kommt bald',
              },
              {
                label: 'Wochenplan planen',
                icon: CalendarDotsIcon,
                onSelect: () => undefined,
                disabled: true,
                hint: 'Kommt bald',
              },
            ]}
          />
        }
      />
      <Outlet />
      <ShoppingListSheet
        open={creatingList}
        list={undefined}
        canDelete={false}
        onClose={() => setCreatingList(false)}
        onCreated={(list) => {
          remember(['einkauf', list.id]);
          void navigate(`/haushalt/einkauf/${list.id}`);
        }}
      />
    </main>
  );
}

/** /haushalt: zuletzt genutzte Unterseite, sonst die Übersicht */
export function HouseholdIndex() {
  const last = localStorage.getItem(STORAGE_KEY);
  if (last && last !== 'uebersicht' && SECTIONS.some((s) => last.startsWith(s.value))) {
    return <Navigate to={last} replace />;
  }
  return <HouseholdOverview />;
}

/** Wie viele Artikel die Übersicht zeigt; die letzte Kachel führt mit „…“ in die Liste */
const PREVIEW_TILES = 5;

/**
 * Startseite von Haushalt: oben das nächste Gericht der Woche, darunter eine Vorschau der
 * Einkaufsliste (die zuletzt geöffnete, sonst die erste).
 */
function HouseholdOverview() {
  const navigate = useNavigate();
  const lists = useShoppingLists().data ?? [];
  const lastListId = localStorage.getItem(LAST_LIST_KEY);
  const list = lists.find((l) => l.id === lastListId) ?? lists[0];
  const items = useShopping(list?.id).data ?? [];
  const { store } = useSelectedStore();
  const open = sortByStore(
    items.filter((i) => !i.done),
    store?.categoryOrder ?? standardCategoryOrder,
  );
  const openList = () => list && void navigate(`/haushalt/einkauf/${list.id}`);

  return (
    <div className="page-content">
      <Section title="Nächstes Gericht">
        {/* Rezepte und Wochenplan folgen: bis dahin der Hinweis, wo das Gericht herkommt */}
        <ListGroup>
          <ListRow
            to="wochenplan"
            icon={CookingPotIcon}
            label="Noch nichts geplant"
            detail="Im Wochenplan legt ihr fest, was es diese Woche gibt."
          />
        </ListGroup>
      </Section>

      {list && (
        <Section
          title={`Einkauf${lists.length > 1 ? ` · ${list.name}` : ''}`}
          action={<SectionAction to="einkauf">Alle Listen</SectionAction>}
        >
          {open.length === 0 ? (
            <ListGroup>
              <ListRow
                icon={ShoppingCartIcon}
                label="Alles eingekauft"
                detail="Antippen, um etwas auf die Liste zu setzen."
                onClick={openList}
              />
            </ListGroup>
          ) : (
            <div className="shop-grid">
              {open.slice(0, PREVIEW_TILES).map((item) => (
                <ItemTile key={item.id} item={item} onClick={openList} />
              ))}
              <button
                type="button"
                className="shop-tile"
                onClick={openList}
                aria-label={`${list.name} öffnen, ${open.length} Artikel offen`}
              >
                <span className="article-badge" aria-hidden>
                  <DotsThreeIcon weight="bold" />
                </span>
                <span className="shop-name">
                  {open.length > PREVIEW_TILES ? `${open.length - PREVIEW_TILES} weitere` : 'Liste'}
                </span>
              </button>
            </div>
          )}
        </Section>
      )}
    </div>
  );
}

export function RecipesPage() {
  return (
    <EmptyState icon={BookOpenIcon} title="Noch keine Rezepte">
      Hier sammelt ihr bald eure Lieblingsrezepte.
    </EmptyState>
  );
}

export function MealPlanPage() {
  return (
    <EmptyState icon={CalendarDotsIcon} title="Noch kein Wochenplan">
      Hier plant ihr bald, was es an welchem Tag zu essen gibt, direkt aus euren Rezepten.
    </EmptyState>
  );
}
