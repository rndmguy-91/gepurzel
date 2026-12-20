import { Outlet } from 'react-router';
import { TabBar } from './TabBar';

/** Rahmen für alle Seiten nach der Anmeldung: Inhalt oben, Tab-Leiste unten. */
export function AppShell() {
  return (
    <div className="app">
      <Outlet />
      <TabBar />
    </div>
  );
}
