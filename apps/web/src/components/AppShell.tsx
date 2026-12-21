import { Outlet } from 'react-router';
import { useKeyboardInset } from '../lib/useKeyboardInset';
import { TabBar } from './TabBar';

/** Rahmen für alle Seiten nach der Anmeldung: Inhalt oben, Tabs unten. */
export function AppShell() {
  useKeyboardInset();
  return (
    <div className="app">
      <Outlet />
      <div className="bottom-bar">
        <TabBar />
      </div>
    </div>
  );
}
