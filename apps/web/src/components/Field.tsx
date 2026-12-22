import type { InputHTMLAttributes } from 'react';
import { plainLabel } from '../lib/noAutofill';

/**
 * Beschriftetes Eingabefeld. Ohne eigenes `autoComplete` ist automatisches Ausfüllen aus
 * (auch Safaris Kontaktvorschläge, siehe `plainLabel`). Anmeldung und Passwörter geben ihr
 * `autoComplete` selbst an und behalten es.
 */
export function Field({
  label,
  autoComplete,
  ...input
}: { label: string } & InputHTMLAttributes<HTMLInputElement>) {
  const off = autoComplete === undefined || autoComplete === 'off';
  return (
    <label className="field">
      <span>{off ? plainLabel(label) : label}</span>
      <input {...input} autoComplete={off ? 'off' : autoComplete} />
    </label>
  );
}
