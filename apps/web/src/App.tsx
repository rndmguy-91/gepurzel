import { Navigate, Route, Routes } from 'react-router';
import { useAuthStatus, useMe } from './auth';
import { DashboardPage } from './pages/DashboardPage';
import { LoginPage } from './pages/LoginPage';
import { SetupPage } from './pages/SetupPage';

/** Entscheidet anhand des Anmeldestatus, was angezeigt wird: Einrichtung, Anmeldung oder App. */
export function App() {
  const status = useAuthStatus();
  const me = useMe();

  if (status.isPending || me.isPending) {
    return <div className="center muted">Lädt …</div>;
  }
  if (status.isError || me.isError) {
    return (
      <div className="center">
        <p>Der Server ist gerade nicht erreichbar.</p>
        <button onClick={() => window.location.reload()}>Erneut versuchen</button>
      </div>
    );
  }
  if (status.data.setupRequired) return <SetupPage />;
  if (!me.data) return <LoginPage />;

  return (
    <Routes>
      <Route path="/" element={<DashboardPage me={me.data} />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
