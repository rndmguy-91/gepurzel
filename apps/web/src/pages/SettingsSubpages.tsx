import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router';
import {
  CaretRightIcon,
  CheckIcon,
  EyedropperIcon,
  FileArrowUpIcon,
  HouseIcon,
  KeyIcon,
  PlusIcon,
  SignOutIcon,
  UserPlusIcon,
} from '@phosphor-icons/react';
import {
  changePasswordSchema,
  createMemberSchema,
  emojiSchema,
  updateProfileSchema,
  type Me,
  type Member,
} from '@gepurzel/shared';
import { api } from '../api';
import {
  useChangePassword,
  useCreateHousehold,
  useLeaveHousehold,
  useLogout,
  useSwitchHousehold,
  useUpdateProfile,
} from '../auth';
import { Avatar } from '../components/Avatar';
import { Field } from '../components/Field';
import { FormError } from '../components/FormError';
import { ACCENT_PRESETS, DEFAULT_ACCENT, applyAccent } from '../lib/theme';

/**
 * Einstellungen › Profil: alles zur eigenen Person – Name, E-Mail, Emoji, Farbe, Passwort – und
 * ganz unten (nur hier) Abmelden. Haushalte stehen unter „Haushalt verwalten“.
 */
export function ProfilePage({ me }: { me: Me }) {
  const logout = useLogout();
  return (
    <div className="account-page">
      <ProfileForm me={me} />
      <EmojiSection me={me} />
      <AccentSection me={me} />
      <PasswordForm />
      <button
        className="button secondary block"
        onClick={() => logout.mutate()}
        disabled={logout.isPending}
      >
        <SignOutIcon className="icon-sm" aria-hidden />
        Abmelden
      </button>
    </div>
  );
}

/**
 * Einstellungen › Haushalt verwalten: eigene Haushalte (wechseln, verlassen, neu anlegen),
 * Mitglieder des aktiven Haushalts und Person hinzufügen. Das eigene Profil steht hier nicht.
 * Google Kalender ist vorerst ausgeblendet (settings/GoogleSection.tsx bleibt bestehen).
 */
export function HouseholdAdminPage({ me }: { me: Me }) {
  const members = useQuery({
    queryKey: ['household', 'members'],
    queryFn: () => api<Member[]>('/household/members'),
  });

  return (
    <div className="account-page">
      <MyHouseholds me={me} />

      <section className="section">
        <h2 className="section-title">Mitglieder · {me.household.name}</h2>
        <ul className="list">
          {members.data?.map((m) => (
            <li key={m.id}>
              <div className="list-row">
                <Avatar name={m.displayName} emoji={m.emoji} size="sm" />
                <span className="list-row-text">
                  {m.displayName}
                  {m.id === me.user.id ? ' (du)' : ''}
                  <small>{m.email}</small>
                </span>
                {m.role === 'OWNER' && <span className="tag">Verwaltung</span>}
              </div>
            </li>
          ))}
        </ul>
        {me.household.role === 'OWNER' && <AddMemberForm />}
      </section>

      <section className="section">
        <h2 className="section-title">Daten</h2>
        <ul className="list">
          <li>
            <Link to="import" className="list-row overview-row">
              <FileArrowUpIcon className="icon-md" aria-hidden />
              <span className="overview-text">
                <strong>Datenimport</strong>
                <span>Kalenderdateien (ICS), z. B. Müllabfuhr</span>
              </span>
              <CaretRightIcon className="icon-sm" aria-hidden />
            </Link>
          </li>
        </ul>
      </section>
    </div>
  );
}

function ProfileForm({ me }: { me: Me }) {
  const update = useUpdateProfile();
  const [displayName, setDisplayName] = useState(me.user.displayName);
  const [email, setEmail] = useState(me.user.email);
  const [saved, setSaved] = useState(false);
  const [validationError, setValidationError] = useState<Error | null>(null);
  const changed = displayName !== me.user.displayName || email !== me.user.email;

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    const parsed = updateProfileSchema.safeParse({ displayName, email });
    if (!parsed.success) {
      setValidationError(new Error(parsed.error.issues[0]?.message));
      return;
    }
    setValidationError(null);
    update.mutate(parsed.data, { onSuccess: () => setSaved(true) });
  }

  return (
    <section className="section">
      <div className="profile-head">
        <Avatar name={me.user.displayName} emoji={me.user.emoji} />
        <span className="overview-text">
          <strong>{me.user.displayName}</strong>
          <span>{me.user.email}</span>
        </span>
      </div>
      <form className="card form-card" onSubmit={onSubmit} noValidate>
        <Field
          label="Name"
          value={displayName}
          onChange={(e) => {
            setDisplayName(e.target.value);
            setSaved(false);
          }}
        />
        <Field
          label="E-Mail"
          // Text mit E-Mail-Tastatur statt type="email": weniger Anlass für Safaris Vorschläge
          inputMode="email"
          autoCapitalize="none"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            setSaved(false);
          }}
        />
        <FormError error={validationError ?? update.error} />
        {saved && !changed && <p className="form-hint">Gespeichert.</p>}
        <button className="button block" type="submit" disabled={!changed || update.isPending}>
          Speichern
        </button>
      </form>
    </section>
  );
}

function PasswordForm() {
  const change = useChangePassword();
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState(false);
  const [validationError, setValidationError] = useState<Error | null>(null);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    if (data['newPassword'] !== data['repeat']) {
      setValidationError(new Error('Die neuen Passwörter stimmen nicht überein'));
      return;
    }
    const parsed = changePasswordSchema.safeParse(data);
    if (!parsed.success) {
      setValidationError(new Error(parsed.error.issues[0]?.message));
      return;
    }
    setValidationError(null);
    change.mutate(parsed.data, {
      onSuccess: () => {
        form.reset();
        setOpen(false);
        setDone(true);
      },
    });
  }

  return (
    <section className="section">
      <h2 className="section-title">Passwort</h2>
      {done && <p className="form-hint">Passwort geändert. Andere Geräte wurden abgemeldet.</p>}
      {open ? (
        <form className="card form-card" onSubmit={onSubmit} noValidate>
          <Field
            label="Bisheriges Passwort"
            name="currentPassword"
            type="password"
            autoComplete="current-password"
          />
          <Field
            label="Neues Passwort (mind. 10 Zeichen)"
            name="newPassword"
            type="password"
            autoComplete="new-password"
          />
          <Field
            label="Neues Passwort wiederholen"
            name="repeat"
            type="password"
            autoComplete="new-password"
          />
          <FormError error={validationError ?? change.error} />
          <button className="button block" type="submit" disabled={change.isPending}>
            Passwort ändern
          </button>
          <button className="button secondary block" type="button" onClick={() => setOpen(false)}>
            Abbrechen
          </button>
        </form>
      ) : (
        <button className="button secondary block" onClick={() => setOpen(true)}>
          <KeyIcon className="icon-sm" aria-hidden />
          Passwort ändern
        </button>
      )}
    </section>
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
    <form className="card" autoComplete="off" onSubmit={onSubmit} noValidate>
      <h3>Person hinzufügen</h3>
      <Field label="Name" name="displayName" required />
      <Field label="E-Mail" name="email" inputMode="email" autoCapitalize="none" required />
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
 * Haushalt verwalten › Haushalte: Antippen wechselt bewusst in einen anderen Haushalt (für
 * diese Sitzung), „Verlassen“ (mit Nachfrage) tritt aus, darunter neuen Haushalt anlegen.
 * Einem bestehenden Haushalt tritt man bei, indem jemand von dort einen hinzufügt.
 */
function MyHouseholds({ me }: { me: Me }) {
  const switchHousehold = useSwitchHousehold();
  const leave = useLeaveHousehold();
  const createHousehold = useCreateHousehold();
  const [leaving, setLeaving] = useState<string | null>(null);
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
              <div className="list-row household-row">
                <button
                  type="button"
                  className="household-switch"
                  aria-current={active ? 'true' : undefined}
                  disabled={active || switchHousehold.isPending}
                  onClick={() => switchHousehold.mutate({ householdId: household.id })}
                >
                  <HouseIcon className="icon-md" weight={active ? 'fill' : 'regular'} aria-hidden />
                  <span className="list-row-text">
                    {household.name}
                    <small>
                      {active ? 'Aktiv' : 'Antippen zum Wechseln'}
                      {household.role === 'OWNER' ? ' · du verwaltest ihn' : ''}
                    </small>
                  </span>
                  {active && <CheckIcon className="icon-sm" aria-hidden />}
                </button>
                {me.households.length > 1 &&
                  (leaving === household.id ? (
                    <button
                      type="button"
                      className="button danger small"
                      disabled={leave.isPending}
                      onClick={() =>
                        leave.mutate(
                          { householdId: household.id },
                          { onSettled: () => setLeaving(null) },
                        )
                      }
                    >
                      Wirklich verlassen?
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="button secondary small"
                      onClick={() => setLeaving(household.id)}
                    >
                      Verlassen
                    </button>
                  ))}
              </div>
            </li>
          );
        })}
      </ul>
      <FormError error={switchHousehold.error ?? leave.error} />
      {creating ? (
        <form className="card form-card" autoComplete="off" onSubmit={onCreate}>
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
      <p className="form-hint">
        Einem anderen Haushalt trittst du bei, wenn dich jemand von dort mit deiner E-Mail-Adresse
        hinzufügt.
      </p>
    </section>
  );
}

/** Vorschläge; über das Feld darunter geht jedes andere Emoji (iPhone: Emoji-Tastatur) */
const EMOJI_CHOICES = [
  '🐻',
  '🐼',
  '🦊',
  '🐱',
  '🐶',
  '🐰',
  '🦁',
  '🐯',
  '🐨',
  '🐸',
  '🐧',
  '🦉',
  '🐝',
  '🦋',
  '🐢',
  '🐙',
  '🌻',
  '🌵',
  '🍀',
  '🌙',
  '⭐',
  '🔥',
  '🌈',
  '⚡',
  '🍕',
  '🍓',
  '☕',
  '🎸',
  '🎨',
  '⚽',
  '🚲',
  '🎮',
];

/**
 * Eigene Primärfarbe: 8 Vorschläge und ein Farbrad für jede andere Farbe. Die App zeigt die
 * Farbe sofort (lib/theme.ts) und speichert sie kurz danach im Konto, damit das Ziehen am
 * Farbrad nicht bei jedem Schritt eine Anfrage auslöst.
 */
function AccentSection({ me }: { me: Me }) {
  const update = useUpdateProfile();
  const saved = me.user.accentColor;
  // Gerade gewählt, aber evtl. noch nicht gespeichert (Farbrad); sonst gilt das Konto
  const [picked, setPicked] = useState<{ value: string | null; from: string | null } | null>(null);
  const shown = picked && picked.from === saved ? picked.value : saved;
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  function choose(hex: string | null, delay = 0) {
    const value = hex === DEFAULT_ACCENT ? null : hex;
    setPicked({ value, from: saved });
    applyAccent(value);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => update.mutate({ accentColor: value }), delay);
  }

  const current = shown ?? DEFAULT_ACCENT;
  const isPreset = ACCENT_PRESETS.some((p) => p.hex === current);
  return (
    <section className="section">
      <h2 className="section-title">Meine Farbe</h2>
      <div className="accent-grid" role="radiogroup" aria-label="Primärfarbe der App">
        {ACCENT_PRESETS.map((preset) => (
          <button
            key={preset.hex}
            type="button"
            role="radio"
            aria-checked={current === preset.hex}
            aria-label={preset.name}
            title={preset.name}
            className="accent-choice"
            style={{ '--accent-choice': preset.hex } as CSSProperties}
            onClick={() => choose(preset.hex)}
          >
            {current === preset.hex && <CheckIcon weight="bold" aria-hidden />}
          </button>
        ))}
        <label
          className={
            isPreset ? 'accent-choice accent-custom' : 'accent-choice accent-custom chosen'
          }
          style={isPreset ? undefined : ({ '--accent-choice': current } as CSSProperties)}
          title="Eigene Farbe"
        >
          <input
            type="color"
            value={current}
            aria-label="Eigene Farbe wählen"
            onChange={(e) => choose(e.target.value, 500)}
          />
          {isPreset ? <EyedropperIcon aria-hidden /> : <CheckIcon weight="bold" aria-hidden />}
        </label>
      </div>
      <FormError error={update.error} />
    </section>
  );
}

/** Eigenes Emoji: ersetzt die Initialen im Avatar (Einstellungen, Mitglieder, Aufgaben) */
function EmojiSection({ me }: { me: Me }) {
  const update = useUpdateProfile();
  const [custom, setCustom] = useState('');
  const [error, setError] = useState<Error | null>(null);
  const current = me.user.emoji;

  function choose(emoji: string | null) {
    setError(null);
    update.mutate({ emoji });
  }

  function onCustom(event: FormEvent) {
    event.preventDefault();
    const parsed = emojiSchema.safeParse(custom);
    if (!parsed.success) {
      setError(new Error(parsed.error.issues[0]?.message));
      return;
    }
    choose(parsed.data);
    setCustom('');
  }

  return (
    <section className="section">
      <h2 className="section-title">Mein Emoji</h2>
      <div className="emoji-grid" role="radiogroup" aria-label="Emoji für deinen Avatar">
        <button
          type="button"
          role="radio"
          aria-checked={!current}
          className="emoji-choice emoji-none"
          onClick={() => choose(null)}
          disabled={update.isPending}
        >
          <Avatar name={me.user.displayName} size="sm" />
          <span className="visually-hidden">Kein Emoji, Initialen zeigen</span>
        </button>
        {[...EMOJI_CHOICES, ...(current && !EMOJI_CHOICES.includes(current) ? [current] : [])].map(
          (emoji) => (
            <button
              key={emoji}
              type="button"
              role="radio"
              aria-checked={current === emoji}
              aria-label={emoji}
              className="emoji-choice"
              onClick={() => choose(emoji)}
              disabled={update.isPending}
            >
              {emoji}
            </button>
          ),
        )}
      </div>
      <form className="emoji-custom" autoComplete="off" onSubmit={onCustom}>
        <Field
          label="Anderes Emoji"
          value={custom}
          onChange={(e) => setCustom(e.target.value)}
          placeholder="z. B. 🦔"
          maxLength={16}
          enterKeyHint="done"
        />
        <button type="submit" className="button secondary" disabled={!custom || update.isPending}>
          Übernehmen
        </button>
      </form>
      <FormError error={error ?? update.error} />
    </section>
  );
}
