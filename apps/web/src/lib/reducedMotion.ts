/** „Bewegung reduzieren“ in den Einstellungen des Geräts */
export const prefersReducedMotion = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;
