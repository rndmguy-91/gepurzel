import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { SignOutIcon, UserCircleIcon, UserPlusIcon } from '@phosphor-icons/react';
import { createMemberSchema, type Me, type Member } from '@gepurzel/shared';
import { api } from '../api';
import { useLogout } from '../auth';
import { Field } from '../components/Field';
import { FormError } from '../components/FormError';
import { PageHeader } from '../components/PageHeader';
import { GoogleSection } from '../settings/GoogleSection';

export function SettingsPage({ me }: { me: Me }) {
  const logout = useLogout();
  const members = useQuery({
    queryKey: ['household', 'members'],
    queryFn: () => api<Member[]>('/household/members'),
  });

  return (
    <main className="page">
      <PageHeader title="Einstellungen" />

      <section className="section">
        <h2 className="section-title">Mein Konto</h2>
        <ul className="list">
          <li>
            <div className="list-row">
              <UserCircleIcon aria-hidden />
              <span className="list-row-text">
                {me.user.displayName}
                <small>{me.user.email}</small>
              </span>
            </div>
          </li>
        </ul>
      </section>

      <section className="section">
        <h2 className="section-title">Haushalt · {me.household.name}</h2>
        <ul className="list">
          {members.data?.map((m) => (
            <li key={m.id}>
              <div className="list-row">
                <span className="list-row-text">
                  {m.displayName}
                  <small>{m.email}</small>
                </span>
                {m.role === 'OWNER' && <span className="tag">Verwaltung</span>}
              </div>
            </li>
          ))}
        </ul>
        {me.household.role === 'OWNER' && <AddMemberForm />}
      </section>

      <GoogleSection />

      <button
        className="button secondary block"
        onClick={() => logout.mutate()}
        disabled={logout.isPending}
      >
        <SignOutIcon className="icon-sm" aria-hidden />
        Abmelden
      </button>
    </main>
  );
}

function AddMemberForm() {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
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
    create.mutate(parsed.data, {
      onSuccess: () => {
        form.reset();
        setOpen(false);
      },
    });
  }

  if (!open) {
    return (
      <button className="button secondary block" onClick={() => setOpen(true)}>
        <UserPlusIcon className="icon-sm" aria-hidden />
        Person hinzufügen
      </button>
    );
  }

  return (
    <form className="card" onSubmit={onSubmit} noValidate>
      <h3>Person hinzufügen</h3>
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
      <button className="button block" type="submit" disabled={create.isPending}>
        Hinzufügen
      </button>
      <button className="button secondary block" type="button" onClick={() => setOpen(false)}>
        Abbrechen
      </button>
    </form>
  );
}
