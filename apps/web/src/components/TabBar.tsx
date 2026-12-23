import {
  CalendarCheckIcon,
  GearSixIcon,
  HouseSimpleIcon,
  SunHorizonIcon,
  type Icon,
} from '@phosphor-icons/react';
import { AiMascot } from './AiMascot';
import { NavLink } from 'react-router';

type Tab = { to: string; label: string; icon: Icon; end?: boolean };

/** Die Hauptbereiche der App. Neue Bereiche (z. B. Wunschliste, Freizeit) kommen hier dazu. */
export const TABS: Tab[] = [
  { to: '/', label: 'Heute', icon: SunHorizonIcon, end: true },
  { to: '/planung', label: 'Planung', icon: CalendarCheckIcon },
  { to: '/haushalt', label: 'Haushalt', icon: HouseSimpleIcon },
  { to: '/einstellungen', label: 'Einstellungen', icon: GearSixIcon },
];

/** Kapsel mit den Hauptbereichen: nur der aktive zeigt neben dem Icon seinen Namen. */
export function TabBar() {
  return (
    <nav className="tabbar" aria-label="Hauptbereiche">
      {TABS.map(({ to, label, icon: TabIcon, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          // Der Name ist bei inaktiven Tabs nicht zu sehen, bleibt aber für Screenreader
          aria-label={label}
          className={({ isActive }) => (isActive ? 'tab active' : 'tab')}
        >
          {({ isActive }) => (
            <>
              <TabIcon weight={isActive ? 'fill' : 'regular'} aria-hidden />
              <span className="tab-label">
                <span>{label}</span>
              </span>
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
}

/**
 * Schwebende Navigation unten, auf jeder Seite gleich: links die Tab-Leiste, rechts der runde
 * KI-Button. Dazwischen bleibt der Inhalt sichtbar und bedienbar.
 */
export function FloatingNav({ onOpenAi }: { onOpenAi: () => void }) {
  return (
    <div className="bottom-bar">
      <TabBar />
      <button
        type="button"
        className="ai-button"
        aria-label="Blassistent öffnen"
        aria-haspopup="dialog"
        onClick={onOpenAi}
      >
        <AiMascot />
      </button>
    </div>
  );
}
