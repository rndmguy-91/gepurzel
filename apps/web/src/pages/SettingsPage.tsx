import { createElement } from 'react';
import { CaretRightIcon, GearSixIcon, HouseLineIcon, type Icon } from '@phosphor-icons/react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router';
import type { Me } from '@gepurzel/shared';
import { Avatar } from '../components/Avatar';
import type { ChipNode } from '../components/ChipNav';
import { PageToolbar } from '../components/PageToolbar';

/** Unterseiten der Einstellungen. Weitere (z. B. Google Kalender) kommen hier dazu. */
type SettingsSection = ChipNode & { icon?: Icon; subtitle?: (me: Me) => string };
const SECTIONS: SettingsSection[] = [
  { value: 'profil', label: 'Profil' },
  {
    value: 'haushalt',
    label: 'Haushalt verwalten',
    icon: HouseLineIcon,
    children: [{ value: 'import', label: 'Datenimport' }],
    subtitle: (me) => me.household.name,
  },
];

/**
 * Tab „Einstellungen“: Die Übersicht zeigt oben das eigene Profil, darunter die weiteren
 * Punkte. In einem Punkt steht oben die gewohnte Chip-Reihe mit Zurück (wie bei Haushalt).
 */
export function SettingsPage() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const path = pathname
    .replace(/^\/einstellungen\/?/, '')
    .split('/')
    .filter(Boolean);

  return (
    <main className="page">
      {path.length > 0 && (
        <PageToolbar
          title="Einstellungen"
          icon={GearSixIcon}
          items={SECTIONS.map(({ value, label, children }) => ({ value, label, children }))}
          path={path}
          onNavigate={(next) => void navigate(['/einstellungen', ...next].join('/'))}
        />
      )}
      <Outlet />
    </main>
  );
}

/** /einstellungen: Profil oben (statt einer Überschrift), darunter die Punkte */
export function SettingsOverview({ me }: { me: Me }) {
  return (
    <div className="more-overview">
      <h1 className="visually-hidden">Einstellungen</h1>
      <Link to="profil" className="profile-row">
        <Avatar name={me.user.displayName} emoji={me.user.emoji} />
        <span className="overview-text">
          <strong>{me.user.displayName}</strong>
          <span>{me.user.email}</span>
        </span>
        <CaretRightIcon className="icon-sm" aria-hidden />
      </Link>

      <ul className="list">
        {SECTIONS.filter((s) => s.icon).map(({ value, label, icon, subtitle }) => (
          <li key={value}>
            <Link to={value} className="list-row overview-row">
              {icon && createElement(icon, { className: 'icon-md', 'aria-hidden': true })}
              <span className="overview-text">
                <strong>{label}</strong>
                {subtitle && <span>{subtitle(me)}</span>}
              </span>
              <CaretRightIcon className="icon-sm" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
