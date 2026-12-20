import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createMemberSchema, type Me, type Member } from '@gepurzel/shared';
import { api } from '../api';
import { useLogout } from '../auth';
import { Field } from '../components/Field';
import { FormError } from '../components/FormError';

const MODULES = [
  { icon: '📅', title: 'Kalender', text: 'Persönliche und gemeinsame Termine' },
  { icon: '✅', title: 'To-dos', text: 'Aufgaben, Fristen und Routinen' },
  { icon: '🍲', title: 'Rezepte', text: 'Sammlung und Wochenessensplan' },
  { icon: '🛒', title: 'Einkauf', text: 'Gemeinsame Einkaufsliste' },
  { icon: '🎁', title: 'Wunschlisten', text: 'Geschenkideen und Geburtstage' },
  { icon: '🎬', title: 'Freizeit', text: 'Ausflüge und Aktivitäten' },
];

function greeting(date = new Date()): string {
  const hour = date.getHours();
  if (hour < 11) return 'Guten Morgen';
  if (hour < 18) return 'Hallo';
  return 'Guten Abend';
}

export function DashboardPage({ me }: { me: Me }) {
  const logout = useLogout();
  const members = useQuery({
    queryKey: ['household', 'members'],
    queryFn: () => api<Member[]>('/household/members'),
  });

  return (
    <main className="dashboard">
      <header className="topbar">
        <div className="brand">🐻 gepurzel</div>
        <button className="link" onClick={() => logout.mutate()}>
          Abmelden
        </button>
      </header>

      <section>
        <h1>
          {greeting()}, {me.user.displayName}!
        </h1>
        <p className="muted">
          {new Intl.DateTimeFormat('de-DE', { dateStyle: 'full' }).format(new Date())} ·{' '}
          {me.household.name}
        </p>
      </section>

      <section className="grid">
        {MODULES.map((m) => (
          <article key={m.title} className="tile">
            <div className="tile-icon">{m.icon}</div>
            <h2>{m.title}</h2>
            <p>{m.text}</p>
            <span className="badge">kommt bald</span>
          </article>
        ))}
      </section>

      <section className="card">
        <h2>Haushalt</h2>
        <ul className="members">
          {members.data?.map((m) => (
            <li key={m.id}>
              <strong>{m.displayName}</strong> <span className="muted">{m.email}</span>
              {m.role === 'OWNER' && <span className="badge">Verwaltung</span>}
            </li>
          ))}
        </ul>
        {me.household.role === 'OWNER' && <AddMemberForm />}
      </section>
    </main>
  );
}

function AddMemberForm() {
  const queryClient = useQueryClient();
  const [validationError, setValidationError] = useState<Error | null>(null);
  const create = useMutation({
    mutationFn: (body: unknown) => api<Member>('/household/members', { method: 'POST', body }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['household', 'members'] }),
  });

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const parsed = createMemberSchema.safeParse(Object.fromEntries(new FormData(form)));
    if (!parsed.success) {
      setValidationError(new Error(parsed.error.issues[0]?.message));
      return;
    }
    setValidationError(null);
    create.mutate(parsed.data, { onSuccess: () => form.reset() });
  }

  return (
    <details>
      <summary>Person hinzufügen</summary>
      <form onSubmit={onSubmit} noValidate>
        <Field label="Name" name="displayName" required />
        <Field label="E-Mail" name="email" type="email" required />
        <Field
          label="Startpasswort (mind. 10 Zeichen)"
          name="password"
          type="password"
          autoComplete="new-password"
          required
        />
        <FormError error={validationError ?? create.error} />
        <button type="submit" disabled={create.isPending}>
          Hinzufügen
        </button>
      </form>
    </details>
  );
}
