import {
  CalendarCheckIcon,
  GearSixIcon,
  HouseSimpleIcon,
  SunHorizonIcon,
  type Icon,
} from '@phosphor-icons/react';
import { NavLink } from 'react-router';

type Tab = { to: string; label: string; icon: Icon; end?: boolean };

/** Die Hauptbereiche der App. Neue Bereiche (z. B. Wunschliste, Freizeit) kommen hier dazu. */
export const TABS: Tab[] = [
  { to: '/', label: 'Heute', icon: SunHorizonIcon, end: true },
  { to: '/planung', label: 'Planung', icon: CalendarCheckIcon },
  { to: '/haushalt', label: 'Haushalt', icon: HouseSimpleIcon },
  { to: '/einstellungen', label: 'Einstellungen', icon: GearSixIcon },
];

export function TabBar() {
  return (
    <nav className="tabbar" aria-label="Hauptbereiche">
      {TABS.map(({ to, label, icon: TabIcon, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          className={({ isActive }) => (isActive ? 'tab active' : 'tab')}
        >
          {({ isActive }) => (
            <>
              <TabIcon weight={isActive ? 'fill' : 'regular'} aria-hidden />
              <span>{label}</span>
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
}
