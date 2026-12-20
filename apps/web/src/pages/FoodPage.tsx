import { BookOpenIcon, ShoppingCartIcon } from '@phosphor-icons/react';
import { NavLink, Outlet } from 'react-router';
import { EmptyState } from '../components/EmptyState';
import { PageHeader } from '../components/PageHeader';

const SECTIONS = [
  { to: 'einkauf', label: 'Einkauf' },
  { to: 'rezepte', label: 'Rezepte' },
];

/** Bereich „Essen“ mit Unterbereichen. Später kommt z. B. der Wochenessensplan dazu. */
export function FoodPage() {
  return (
    <main className="page">
      <PageHeader title="Essen" />
      <nav className="segmented" aria-label="Bereiche von Essen">
        {SECTIONS.map(({ to, label }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) => (isActive ? 'segment active' : 'segment')}
          >
            {label}
          </NavLink>
        ))}
      </nav>
      <Outlet />
    </main>
  );
}

export function ShoppingPage() {
  return (
    <EmptyState icon={ShoppingCartIcon} title="Die Einkaufsliste ist leer">
      Hier steht bald, was ihr einkaufen müsst, auch direkt aus Rezepten.
    </EmptyState>
  );
}

export function RecipesPage() {
  return (
    <EmptyState icon={BookOpenIcon} title="Noch keine Rezepte">
      Hier sammelt ihr bald eure Lieblingsrezepte.
    </EmptyState>
  );
}
