import { GearSixIcon, HouseLineIcon, type Icon } from '@phosphor-icons/react';
import { Outlet, useLocation, useNavigate } from 'react-router';
import type { Me } from '@gepurzel/shared';
import { Avatar } from '../components/Avatar';
import type { ChipNode } from '../components/ChipNav';
import { ListGroup, ListRow } from '../components/List';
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
    <div className="page-content">
      <h1 className="visually-hidden">Einstellungen</h1>
      <ListGroup>
        <ListRow
          to="profil"
          leading={<Avatar name={me.user.displayName} emoji={me.user.emoji} size="md" />}
          leadingSize="tile"
          label={<strong>{me.user.displayName}</strong>}
          detail={me.user.email}
        />
      </ListGroup>

      <ListGroup as="ul">
        {SECTIONS.filter((s) => s.icon).map(({ value, label, icon, subtitle }) => (
          <li key={value}>
            <ListRow to={value} icon={icon} label={label} detail={subtitle?.(me)} />
          </li>
        ))}
      </ListGroup>

      {/* Namensnennung nach CC BY 4.0, muss sichtbar bleiben */}
      <p className="legal-note">
        Lebensmittel-Icons:{' '}
        <a href="https://foodiconpack.com" target="_blank" rel="noreferrer">
          Food Icon Pack
        </a>{' '}
        von Michael Bollin, Lizenz{' '}
        <a
          href="https://creativecommons.org/licenses/by/4.0/deed.de"
          target="_blank"
          rel="noreferrer"
        >
          CC BY 4.0
        </a>
        , Farbe angepasst.
      </p>
    </div>
  );
}
