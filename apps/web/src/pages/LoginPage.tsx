import { useState, type FormEvent } from 'react';
import { loginSchema } from '@gepurzel/shared';
import { useLogin } from '../auth';
import { Field } from '../components/Field';
import { FormError } from '../components/FormError';
import { ListGroup } from '../components/List';

export function LoginPage() {
  const login = useLogin();
  const [validationError, setValidationError] = useState<Error | null>(null);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    const parsed = loginSchema.safeParse(data);
    if (!parsed.success) {
      setValidationError(new Error(parsed.error.issues[0]?.message));
      return;
    }
    setValidationError(null);
    login.mutate(parsed.data);
  }

  return (
    <main className="auth-page">
      <div className="auth-card">
        <header>
          <div className="wordmark">gepurzel</div>
          <h1>Willkommen zurück</h1>
        </header>
        <form onSubmit={onSubmit} noValidate>
          <ListGroup>
            <Field label="E-Mail" name="email" type="email" autoComplete="username" required />
            <Field
              label="Passwort"
              name="password"
              type="password"
              autoComplete="current-password"
              required
            />
          </ListGroup>
          <FormError error={validationError ?? login.error} />
          <button className="button block" type="submit" disabled={login.isPending}>
            {login.isPending ? 'Anmelden …' : 'Anmelden'}
          </button>
        </form>
      </div>
    </main>
  );
}
