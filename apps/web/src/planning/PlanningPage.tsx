import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { CalendarCheckIcon, PlusIcon } from '@phosphor-icons/react';
import { Navigate, Outlet, useLocation, useNavigate, useOutletContext } from 'react-router';
import type { ChipNode } from '../components/ChipNav';
import { PageToolbar } from '../components/PageToolbar';
import { useProjects } from '../data/hooks';
import { TodoSheet, type TodoDefaults } from '../todos/TodoSheet';

const SECTIONS: ChipNode[] = [
  { value: 'kalender', label: 'Kalender' },
  { value: 'aufgaben', label: 'Aufgaben' },
  { value: 'projekte', label: 'Projekte' },
];
const STORAGE_KEY = 'gepurzel.planung';

/** Was Unterseiten von Planung bekommen */
export type PlanningContext = {
  /** erste Zeile mit Chip-Reihe und gemeinsamem Plus; die Seite setzt sie oben ein */
  toolbar: ReactNode;
  /** gemeinsamen Erstellen-Dialog öffnen, z. B. nach Tippen auf eine Uhrzeit im Kalender */
  openCreate: (defaults?: TodoDefaults) => void;
  /** Voreinstellungen, die das Plus gerade nutzt (Tag im Kalender, Projekt …) */
  setCreateDefaults: (get: (() => TodoDefaults | undefined) | null) => void;
};

export const usePlanning = () => useOutletContext<PlanningContext>();

/** Meldet, mit welchen Voreinstellungen das Plus auf dieser Unterseite einen Eintrag anlegt */
export function useCreateDefaults(get: () => TodoDefaults | undefined) {
  const { setCreateDefaults } = usePlanning();
  const latest = useRef(get);
  useEffect(() => {
    latest.current = get;
  });
  useEffect(() => {
    setCreateDefaults(() => latest.current());
    return () => setCreateDefaults(null);
  }, [setCreateDefaults]);
}

/**
 * Tab „Planung“: Kalender, Aufgaben und Projekte. Oben die Chip-Reihe wie bei Haushalt,
 * aber flach (alle drei bleiben sichtbar, der aktive ist schwarz), rechts ein einziges Plus
 * für alles. Ob daraus eine Aufgabe oder ein Termin wird, ergibt sich im Dialog.
 */
export function PlanningPage() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const path = pathname
    .replace(/^\/planung\/?/, '')
    .split('/')
    .filter(Boolean);
  const current = path.join('/');
  useEffect(() => {
    if (current) localStorage.setItem(STORAGE_KEY, current);
  }, [current]);

  // Projekte als nächste Ebene: Planung › Projekte › Garten gestalten
  const projects = useProjects().data ?? [];
  const sections = SECTIONS.map((section) =>
    section.value === 'projekte'
      ? { ...section, children: projects.map((p) => ({ value: p.id, label: p.name })) }
      : section,
  );

  const [sheet, setSheet] = useState<{ open: boolean; defaults?: TodoDefaults }>({ open: false });
  const defaultsRef = useRef<(() => TodoDefaults | undefined) | null>(null);
  const setCreateDefaults = useCallback((get: (() => TodoDefaults | undefined) | null) => {
    defaultsRef.current = get;
  }, []);
  const openCreate = useCallback(
    (defaults?: TodoDefaults) => setSheet({ open: true, defaults }),
    [],
  );

  const toolbar = (
    <PageToolbar
      title="Planung"
      icon={CalendarCheckIcon}
      items={sections}
      path={path}
      flat
      onNavigate={(next) => void navigate(['/planung', ...next].join('/'))}
      action={
        <button
          type="button"
          className="fab"
          aria-label="Neuer Eintrag"
          onClick={() => openCreate(defaultsRef.current?.())}
        >
          <PlusIcon className="icon-md" weight="bold" aria-hidden />
        </button>
      }
    />
  );

  return (
    <>
      <Outlet context={{ toolbar, openCreate, setCreateDefaults } satisfies PlanningContext} />
      <TodoSheet
        open={sheet.open}
        defaults={sheet.defaults}
        onClose={() => setSheet({ open: false })}
      />
    </>
  );
}

/** /planung: zuletzt genutzte Unterseite, beim ersten Mal der Kalender */
export function PlanningIndex() {
  const last = localStorage.getItem(STORAGE_KEY);
  const valid = last && SECTIONS.some((s) => last === s.value || last.startsWith(`${s.value}/`));
  return <Navigate to={valid ? last : 'kalender'} replace />;
}
