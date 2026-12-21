import { Navigate, Route, Routes } from 'react-router';
import { useAuthStatus, useMe } from './auth';
import { AppShell } from './components/AppShell';
import { CalendarPage } from './pages/CalendarPage';
import { FoodIndex, FoodPage, MealPlanPage, RecipesPage } from './pages/FoodPage';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { SettingsPage } from './pages/SettingsPage';
import { SetupPage } from './pages/SetupPage';
import { TodosPage } from './pages/TodosPage';
import { ShoppingListsPage } from './shopping/ShoppingListsPage';
import { ShoppingPage } from './shopping/ShoppingPage';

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
        <button className="button" onClick={() => window.location.reload()}>
          Erneut versuchen
        </button>
      </div>
    );
  }
  if (status.data.setupRequired) return <SetupPage />;
  if (!me.data) return <LoginPage />;

  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<HomePage me={me.data} />} />
        <Route path="kalender" element={<CalendarPage me={me.data} />} />
        <Route path="todos" element={<TodosPage />} />
        <Route path="essen" element={<FoodPage />}>
          <Route index element={<FoodIndex />} />
          <Route path="einkauf" element={<ShoppingListsPage />} />
          <Route path="einkauf/:listId" element={<ShoppingPage />} />
          <Route path="rezepte" element={<RecipesPage />} />
          <Route path="wochenplan" element={<MealPlanPage />} />
        </Route>
        <Route path="einstellungen" element={<SettingsPage me={me.data} />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
