import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckIcon,
  HouseIcon,
  PlusIcon,
  SignOutIcon,
  UserCircleIcon,
  UserPlusIcon,
} from '@phosphor-icons/react';
import { createMemberSchema, type Me, type Member } from '@gepurzel/shared';
import { api } from '../api';
import { useCreateHousehold, useLogout, useSwitchHousehold } from '../auth';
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

      <HouseholdsSection me={me} />

      <section className="section">
        <h2 className="section-title">Mitglieder · {me.household.name}</h2>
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
        label="Startpasswort (nur für neue Konten, mind. 10 Zeichen)"
        name="password"
        type="password"
        autoComplete="new-password"
      />
      <p className="form-hint">
        Hat die Person schon ein Konto (z. B. aus einem anderen Haushalt), reicht die E-Mail.
      </p>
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

/**
 * Haushalte der Person: Antippen wechselt bewusst in einen anderen Haushalt (für diese
 * Sitzung). Alle Bereiche zeigen danach dessen Daten. Darunter: neuen Haushalt anlegen.
 */
function HouseholdsSection({ me }: { me: Me }) {
  const switchHousehold = useSwitchHousehold();
  const createHousehold = useCreateHousehold();
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');

  function onCreate(event: FormEvent) {
    event.preventDefault();
    createHousehold.mutate(
      { name },
      {
        onSuccess: () => {
          setName('');
          setCreating(false);
        },
      },
    );
  }

  return (
    <section className="section">
      <h2 className="section-title">Haushalte</h2>
      <ul className="list">
        {me.households.map((household) => {
          const active = household.id === me.household.id;
          return (
            <li key={household.id}>
              <button
                type="button"
                className="list-row household-row"
                aria-current={active ? 'true' : undefined}
                disabled={active || switchHousehold.isPending}
                onClick={() => switchHousehold.mutate({ householdId: household.id })}
              >
                <HouseIcon className="icon-md" weight={active ? 'fill' : 'regular'} aria-hidden />
                <span className="list-row-text">
                  {household.name}
                  <small>{active ? 'Aktiv' : 'Antippen zum Wechseln'}</small>
                </span>
                {household.role === 'OWNER' && <span className="tag">Verwaltung</span>}
                {active && <CheckIcon className="icon-sm" aria-hidden />}
              </button>
            </li>
          );
        })}
      </ul>
      <FormError error={switchHousehold.error} />
      {creating ? (
        <form className="card" onSubmit={onCreate}>
          <h3>Neuer Haushalt</h3>
          <Field
            label="Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="z. B. Ferienhaus"
            required
            maxLength={80}
            autoFocus
          />
          <p className="form-hint">Du verwaltest ihn und wechselst direkt hinein.</p>
          <FormError error={createHousehold.error} />
          <button className="button block" type="submit" disabled={createHousehold.isPending}>
            Anlegen
          </button>
          <button
            className="button secondary block"
            type="button"
            onClick={() => setCreating(false)}
          >
            Abbrechen
          </button>
        </form>
      ) : (
        <button className="button secondary block" onClick={() => setCreating(true)}>
          <PlusIcon className="icon-sm" weight="bold" aria-hidden />
          Neuer Haushalt
        </button>
      )}
    </section>
  );
}
