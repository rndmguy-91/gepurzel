import { useCallback, useState } from 'react';
import { Outlet, useLocation } from 'react-router';
import { useKeyboardInset } from '../lib/useKeyboardInset';
import { AiChat } from './AiChat';
import { PullToRefresh } from './PullToRefresh';
import { FloatingNav } from './TabBar';

/**
 * Rahmen für alle Seiten nach der Anmeldung: Inhalt, darüber schwebend Tabs und KI-Button.
 * Der KI-Chat liegt hier und nicht in einer Seite: Er öffnet sich überall über der aktuellen
 * Seite, die samt Scrollposition stehen bleibt.
 */
export function AppShell() {
  useKeyboardInset();
  const { pathname } = useLocation();
  const [aiOpen, setAiOpen] = useState(false);
  const openAi = useCallback(() => setAiOpen(true), []);
  const closeAi = useCallback(() => setAiOpen(false), []);

  return (
    <div className="app">
      <PullToRefresh />
      <Outlet />
      <FloatingNav onOpenAi={openAi} />
      {/* Nicht in der Leiste: die ist bei offener Tastatur ausgeblendet */}
      <AiChat open={aiOpen} onClose={closeAi} context={pathname.split('/')[1] || 'home'} />
    </div>
  );
}
