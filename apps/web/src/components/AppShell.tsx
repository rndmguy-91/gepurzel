import { Outlet, useLocation } from 'react-router';
import { AiBar } from './AiBar';
import { TabBar } from './TabBar';

/** Rahmen für alle Seiten nach der Anmeldung: Inhalt oben, KI-Leiste und Tabs unten. */
export function AppShell() {
  const { pathname } = useLocation();
  const area = pathname.split('/')[1] || 'home';
  // In den Einstellungen gibt es keine KI-Leiste
  const showAi = area !== 'einstellungen';

  return (
    <div className={showAi ? 'app has-ai' : 'app'}>
      <Outlet />
      <div className="bottom-bar">
        {showAi && <AiBar context={area} />}
        <TabBar />
      </div>
    </div>
  );
}
