import { useState, type FormEvent } from 'react';
import { setupSchema } from '@gepurzel/shared';
import { useSetup } from '../auth';
import { Field } from '../components/Field';
import { FormError } from '../components/FormError';
import { ListGroup } from '../components/List';

/** Wird nur angezeigt, solange es noch kein Konto gibt. */
export function SetupPage() {
  const setup = useSetup();
  const [validationError, setValidationError] = useState<Error | null>(null);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = setupSchema.safeParse(Object.fromEntries(new FormData(event.currentTarget)));
    if (!parsed.success) {
      setValidationError(new Error(parsed.error.issues[0]?.message));
      return;
    }
    setValidationError(null);
    setup.mutate(parsed.data);
  }

  return (
    <main className="auth-page">
      <div className="auth-card">
        <header>
          <div className="wordmark">gepurzel</div>
          <h1>Einrichtung</h1>
          <p className="muted">
            Lege euren Haushalt und dein Konto an. Weitere Personen kannst du danach hinzufügen.
          </p>
        </header>
        <form onSubmit={onSubmit} noValidate>
          <ListGroup>
            <Field
              label="Name des Haushalts"
              name="householdName"
              placeholder="z. B. Bärenhöhle"
              required
            />
            <Field label="Dein Name" name="displayName" autoComplete="name" required />
            <Field label="E-Mail" name="email" type="email" autoComplete="username" required />
            <Field
              label="Passwort (mind. 10 Zeichen)"
              name="password"
              type="password"
              autoComplete="new-password"
              required
            />
          </ListGroup>
          <FormError error={validationError ?? setup.error} />
          <button className="button block" type="submit" disabled={setup.isPending}>
            {setup.isPending ? 'Wird eingerichtet …' : 'Haushalt anlegen'}
          </button>
        </form>
      </div>
    </main>
  );
}
