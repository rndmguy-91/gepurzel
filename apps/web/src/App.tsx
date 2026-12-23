import { Navigate, Route, Routes, useLocation } from 'react-router';
import { useAuthStatus, useMe } from './auth';
import { AppShell } from './components/AppShell';
import { Notice } from './components/Notice';
import { HomePage } from './pages/HomePage';
import { HouseholdPage } from './pages/HouseholdPage';
import { setDraftHousehold } from './meals/draftStore';
import { MealPlanPage } from './meals/MealPlanPage';
import { RecipesPage } from './meals/RecipesPage';
import { LoginPage } from './pages/LoginPage';
import { SettingsOverview, SettingsPage } from './pages/SettingsPage';
import { HouseholdAdminPage, ProfilePage } from './pages/SettingsSubpages';
import { SetupPage } from './pages/SetupPage';
import { CalendarPage } from './planning/CalendarPage';
import { PlanningIndex, PlanningPage } from './planning/PlanningPage';
import { ProjectPage, ProjectsPage } from './planning/ProjectsPage';
import { ImportPage } from './pages/ImportPage';
import { TasksPage } from './planning/TasksPage';
import { ShoppingListsPage } from './shopping/ShoppingListsPage';
import { ShoppingPage } from './shopping/ShoppingPage';
import { useEffect } from 'react';
import { applyAccent } from './lib/theme';

/** Frühere Adressen (Lesezeichen, installierte App) auf die heutigen umleiten */
const LEGACY_PATHS: [RegExp, string][] = [
  [/^\/kalender/, '/planung/kalender'],
  [/^\/todos/, '/planung/aufgaben'],
  [/^\/essen/, '/haushalt'],
  [/^\/mehr\/einkauf/, '/haushalt/einkauf'],
  [/^\/mehr\/konto/, '/einstellungen/profil'],
  [/^\/mehr/, '/einstellungen'],
];

function LegacyRedirect() {
  const { pathname } = useLocation();
  const { search } = useLocation();
  const match = LEGACY_PATHS.find(([pattern]) => pattern.test(pathname));
  return <Navigate to={match ? pathname.replace(match[0], match[1]) + search : '/'} replace />;
}

/** Entscheidet anhand des Anmeldestatus, was angezeigt wird: Einrichtung, Anmeldung oder App. */
export function App() {
  const status = useAuthStatus();
  const me = useMe();

  // Farbschema der angemeldeten Person (null = Standard). Nur wenn der Stand bekannt ist,
  // damit beim Laden nicht kurz auf den Standard zurückgesetzt wird.
  const accent = me.data === undefined ? undefined : (me.data?.user.accentColor ?? null);
  useEffect(() => {
    if (accent !== undefined) applyAccent(accent);
  }, [accent]);

  if (status.isPending || me.isPending) {
    return <div className="center muted">Lädt …</div>;
  }
  if (status.isError || me.isError) {
    return (
      <div className="center">
        <Notice tone="error">Der Server ist gerade nicht erreichbar.</Notice>
        <button className="button" onClick={() => window.location.reload()}>
          Erneut versuchen
        </button>
      </div>
    );
  }
  if (status.data.setupRequired) return <SetupPage />;
  if (!me.data) return <LoginPage />;
  setDraftHousehold(me.data.household.id);

  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<HomePage me={me.data} />} />
        <Route path="planung" element={<PlanningPage />}>
          <Route index element={<PlanningIndex />} />
          <Route path="kalender" element={<CalendarPage me={me.data} />} />
          <Route path="aufgaben" element={<TasksPage me={me.data} />} />
          <Route path="projekte" element={<ProjectsPage />} />
          <Route path="projekte/:id" element={<ProjectPage />} />
        </Route>
        <Route path="haushalt" element={<HouseholdPage />}>
          <Route index element={<Navigate to="wochenplan" replace />} />
          <Route path="einkauf" element={<ShoppingListsPage />} />
          <Route path="einkauf/:listId" element={<ShoppingPage />} />
          <Route path="rezepte" element={<RecipesPage />} />
          <Route path="rezepte/:recipeId" element={<RecipesPage />} />
          <Route path="wochenplan" element={<MealPlanPage />} />
        </Route>
        <Route path="einstellungen" element={<SettingsPage />}>
          <Route index element={<SettingsOverview me={me.data} />} />
          <Route path="profil" element={<ProfilePage me={me.data} />} />
          <Route path="emoji" element={<Navigate to="/einstellungen/profil" replace />} />
          <Route path="haushalt" element={<HouseholdAdminPage me={me.data} />} />
          <Route path="haushalt/import" element={<ImportPage />} />
        </Route>
        <Route path="kalender" element={<LegacyRedirect />} />
        <Route path="todos" element={<LegacyRedirect />} />
        <Route path="essen/*" element={<LegacyRedirect />} />
        <Route path="mehr/*" element={<LegacyRedirect />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
