import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Feste Zeitzone mit Sommerzeit: Planungstage und Uhrzeiten sind lokal
    env: { TZ: 'Europe/Berlin' },
  },
});
