import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckIcon,
  EyedropperIcon,
  CookingPotIcon,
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
import { MealSettingsSheet } from '../meals/MealSettingsSheet';
import { Avatar } from '../components/Avatar';
import { Field } from '../components/Field';
import { FormError } from '../components/FormError';
import { ActionRow, FormGroup, FormRow, ListGroup, ListRow } from '../components/List';
import { Notice } from '../components/Notice';
import { Section } from '../components/Section';
import { plainLabel } from '../lib/noAutofill';
import { ACCENT_PRESETS, DEFAULT_ACCENT, applyAccent, deriveTheme } from '../lib/theme';

/**
 * Einstellungen › Profil: alles zur eigenen Person – Name, E-Mail, Emoji, Farbe, Passwort – und
 * ganz unten (nur hier) Abmelden. Haushalte stehen unter „Haushalt verwalten“.
 */
export function ProfilePage({ me }: { me: Me }) {
  const logout = useLogout();
  return (
    <div className="page-content">
      <ProfileForm me={me} />
      <EmojiSection me={me} />
      <AccentSection me={me} />
      <PasswordForm />
      <ListGroup>
        <ActionRow icon={SignOutIcon} disabled={logout.isPending} onClick={() => logout.mutate()}>
          Abmelden
        </ActionRow>
      </ListGroup>
    </div>
  );
}

/**
 * Einstellungen › Haushalt verwalten: eigene Haushalte (wechseln, verlassen, neu anlegen),
 * Mitglieder des aktiven Haushalts und Person hinzufügen. Das eigene Profil steht hier nicht.
 * Google Kalender ist vorerst ausgeblendet (settings/GoogleSection.tsx bleibt bestehen).
 */
export function HouseholdAdminPage({ me }: { me: Me }) {
  const [mealSettings, setMealSettings] = useState(false);
  const members = useQuery({
    queryKey: ['household', 'members'],
    queryFn: () => api<Member[]>('/household/members'),
  });

  return (
    <div className="page-content">
      <MyHouseholds me={me} />

      <Members me={me} members={members.data} />

      <Section title="Essen">
        <ListGroup>
          <ListRow
            icon={CookingPotIcon}
            label="Vorgaben für den Wochenplan"
            detail="Kochtage, Portionen, Vorlieben, Einkaufsliste"
            onClick={() => setMealSettings(true)}
          />
        </ListGroup>
      </Section>
      <MealSettingsSheet open={mealSettings} onClose={() => setMealSettings(false)} />

      <Section title="Daten">
        <ListGroup>
          <ListRow
            to="import"
            icon={FileArrowUpIcon}
            label="Datenimport"
            detail="Kalenderdateien (ICS), z. B. Müllabfuhr"
          />
        </ListGroup>
      </Section>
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
    <form className="page-content" onSubmit={onSubmit} noValidate>
      <div className="profile-head">
        <Avatar name={me.user.displayName} emoji={me.user.emoji} />
        <h2>{me.user.displayName}</h2>
      </div>
      <Section title="Meine Daten">
        <ListGroup>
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
        </ListGroup>
        <FormError error={validationError ?? update.error} />
        {saved && !changed && <Notice tone="success">Gespeichert.</Notice>}
        {changed && (
          <button className="button block" type="submit" disabled={update.isPending}>
            Speichern
          </button>
        )}
      </Section>
    </form>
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
    <Section title="Passwort">
      {done && <Notice tone="success">Passwort geändert. Andere Geräte wurden abgemeldet.</Notice>}
      {open ? (
        <form onSubmit={onSubmit} noValidate>
          <ListGroup>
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
          </ListGroup>
          <FormError error={validationError ?? change.error} />
          <FormButtons
            submit="Speichern"
            pending={change.isPending}
            onCancel={() => setOpen(false)}
          />
        </form>
      ) : (
        <ListGroup>
          <ActionRow icon={KeyIcon} onClick={() => setOpen(true)}>
            Passwort ändern
          </ActionRow>
        </ListGroup>
      )}
    </Section>
  );
}

/** Abbrechen und Absenden unter einem Formular auf der Seite */
function FormButtons({
  submit,
  pending,
  onCancel,
}: {
  submit: string;
  pending: boolean;
  onCancel: () => void;
}) {
  return (
    <div className="button-row">
      <button className="button secondary" type="button" onClick={onCancel}>
        Abbrechen
      </button>
      <button className="button" type="submit" disabled={pending}>
        {submit}
      </button>
    </div>
  );
}

/** Mitglieder des aktiven Haushalts; wer verwaltet, fügt hier Personen hinzu */
function Members({ me, members }: { me: Me; members: Member[] | undefined }) {
  const [adding, setAdding] = useState(false);
  const canAdd = me.household.role === 'OWNER';
  return (
    <Section title={`Mitglieder · ${me.household.name}`}>
      <ListGroup as="ul">
        {members?.map((m) => (
          <li key={m.id}>
            <ListRow
              leading={<Avatar name={m.displayName} emoji={m.emoji} size="sm" />}
              leadingSize="avatar"
              label={`${m.displayName}${m.id === me.user.id ? ' (du)' : ''}`}
              detail={m.email}
              value={m.role === 'OWNER' && 'Verwaltung'}
            />
          </li>
        ))}
        {canAdd && !adding && (
          <li>
            <ActionRow icon={UserPlusIcon} onClick={() => setAdding(true)}>
              Person hinzufügen
            </ActionRow>
          </li>
        )}
      </ListGroup>
      {adding && <AddMemberForm onDone={() => setAdding(false)} />}
    </Section>
  );
}

function AddMemberForm({ onDone }: { onDone: () => void }) {
  const queryClient = useQueryClient();
  const [validationError, setValidationError] = useState<Error | null>(null);
  const create = useMutation({
    mutationFn: (body: unknown) => api<Member>('/household/members', { method: 'POST', body }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['household', 'members'] }),
  });

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = createMemberSchema.safeParse(
      Object.fromEntries(new FormData(event.currentTarget)),
    );
    if (!parsed.success) {
      setValidationError(new Error(parsed.error.issues[0]?.message));
      return;
    }
    setValidationError(null);
    create.mutate(parsed.data, {
      onSuccess: onDone,
    });
  }

  return (
    <form autoComplete="off" onSubmit={onSubmit} noValidate>
      <div>
        <FormGroup label="Person hinzufügen">
          <ListGroup>
            <Field label="Name" name="displayName" required />
            <Field label="E-Mail" name="email" inputMode="email" autoCapitalize="none" required />
            <Field
              label="Startpasswort (nur für neue Konten, mind. 10 Zeichen)"
              name="password"
              type="password"
              autoComplete="new-password"
            />
          </ListGroup>
        </FormGroup>
        <p className="form-hint">
          Hat die Person schon ein Konto (z. B. aus einem anderen Haushalt), reicht die E-Mail.
        </p>
      </div>
      <FormError error={validationError ?? create.error} />
      <FormButtons submit="Hinzufügen" pending={create.isPending} onCancel={onDone} />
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
    <Section title="Haushalte">
      <div>
        <ListGroup as="ul">
          {me.households.map((household) => {
            const active = household.id === me.household.id;
            const switchTo = () => switchHousehold.mutate({ householdId: household.id });
            return (
              <li key={household.id}>
                <ListRow
                  aria-current={active ? 'true' : undefined}
                  icon={HouseIcon}
                  label={household.name}
                  detail={[
                    active ? 'Aktiv' : 'Antippen zum Wechseln',
                    household.role === 'OWNER' ? 'du verwaltest ihn' : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                  value={
                    active && (
                      <CheckIcon className="icon-sm list-row-check" weight="bold" aria-hidden />
                    )
                  }
                  chevron={false}
                  onClick={active || switchHousehold.isPending ? undefined : switchTo}
                  actions={
                    me.households.length > 1 && (
                      <button
                        type="button"
                        className={
                          leaving === household.id ? 'text-button danger' : 'text-button quiet'
                        }
                        disabled={leave.isPending}
                        onClick={() =>
                          leaving === household.id
                            ? leave.mutate(
                                { householdId: household.id },
                                { onSettled: () => setLeaving(null) },
                              )
                            : setLeaving(household.id)
                        }
                      >
                        {leaving === household.id ? 'Wirklich verlassen?' : 'Verlassen'}
                      </button>
                    )
                  }
                />
              </li>
            );
          })}
          {!creating && (
            <li>
              <ActionRow icon={PlusIcon} onClick={() => setCreating(true)}>
                Neuer Haushalt
              </ActionRow>
            </li>
          )}
        </ListGroup>
        <p className="form-hint">
          Einem anderen Haushalt trittst du bei, wenn dich jemand von dort mit deiner E-Mail-Adresse
          hinzufügt.
        </p>
      </div>
      <FormError error={switchHousehold.error ?? leave.error} />
      {creating && (
        <form autoComplete="off" onSubmit={onCreate}>
          <div>
            <FormGroup label="Neuer Haushalt">
              <ListGroup>
                <Field
                  label="Name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="z. B. Ferienhaus"
                  required
                  maxLength={80}
                  autoFocus
                />
              </ListGroup>
            </FormGroup>
            <p className="form-hint">Du verwaltest ihn und wechselst direkt hinein.</p>
          </div>
          <FormError error={createHousehold.error} />
          <FormButtons
            submit="Anlegen"
            pending={createHousehold.isPending}
            onCancel={() => setCreating(false)}
          />
        </form>
      )}
    </Section>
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

/** Kreis in der Farbe, das Häkchen darauf lesbar */
const accentStyle = (hex: string) =>
  ({ '--accent-choice': hex, '--accent-on': deriveTheme(hex).onPrimary }) as CSSProperties;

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
    <Section title="Meine Farbe">
      <div className="card choice-grid" role="radiogroup" aria-label="Primärfarbe der App">
        {ACCENT_PRESETS.map((preset) => (
          <button
            key={preset.hex}
            type="button"
            role="radio"
            aria-checked={current === preset.hex}
            aria-label={preset.name}
            title={preset.name}
            className="choice accent-choice"
            style={accentStyle(preset.hex)}
            onClick={() => choose(preset.hex)}
          >
            {current === preset.hex && <CheckIcon weight="bold" aria-hidden />}
          </button>
        ))}
        <label
          className={
            isPreset ? 'choice accent-choice accent-custom' : 'choice accent-choice chosen'
          }
          style={isPreset ? undefined : accentStyle(current)}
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
    </Section>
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
    <Section title="Mein Emoji">
      <div className="card choice-grid" role="radiogroup" aria-label="Emoji für deinen Avatar">
        <button
          type="button"
          role="radio"
          aria-checked={!current}
          className="choice emoji-choice"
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
              className="choice emoji-choice"
              onClick={() => choose(emoji)}
              disabled={update.isPending}
            >
              {emoji}
            </button>
          ),
        )}
      </div>
      <form autoComplete="off" onSubmit={onCustom}>
        <ListGroup>
          <FormRow as="label" label={plainLabel('Anderes Emoji')}>
            <input
              className="row-input"
              autoComplete="off"
              value={custom}
              onChange={(e) => setCustom(e.target.value)}
              placeholder="z. B. 🦔"
              maxLength={16}
              enterKeyHint="done"
            />
            {custom && (
              <button type="submit" className="text-button" disabled={update.isPending}>
                Übernehmen
              </button>
            )}
          </FormRow>
        </ListGroup>
      </form>
      <FormError error={error ?? update.error} />
    </Section>
  );
}
