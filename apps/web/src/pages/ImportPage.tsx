import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { BellIcon, FileArrowUpIcon } from '@phosphor-icons/react';
import {
  ICS_MAX_BYTES,
  minuteToTime,
  type IcsCategoryConfig,
  type IcsEntryStatus,
  type IcsImportInput,
  type IcsImportResult,
  type IcsPreview,
  type ReminderInput,
  type TodoColor,
} from '@gepurzel/shared';
import { ColorSwatches } from '../components/ColorSwatches';
import { Field } from '../components/Field';
import { FormError } from '../components/FormError';
import { ActionRow, FormGroup, ListGroup, ListRow, OptionRow, SwitchRow } from '../components/List';
import { Notice } from '../components/Notice';
import { ReminderEditor } from '../components/ReminderEditor';
import { Section } from '../components/Section';
import { useIcsImport, useIcsPreview, useImportSources } from '../data/hooks';
import { formatShortDate, fromIsoDate } from '../lib/dates';

const STATUS_LABELS: Record<IcsEntryStatus, string> = {
  new: 'Neu',
  changed: 'Geändert',
  unchanged: 'Schon vorhanden',
  past: 'Vergangen',
  excluded: 'Ausgelassen',
};

const TARGET_LABELS = { event: 'Termine', task: 'Aufgaben', both: 'Termin + Aufgabe' };
const TARGET_HINTS = {
  event: 'Im Kalender, ohne Häkchen.',
  task: 'Abhakbare Aufgaben, fällig am jeweiligen Tag – nicht im Kalender.',
  both: 'Im Kalender und abhakbar: Aufgaben mit Termin am jeweiligen Tag.',
};

/** So viele Einträge zeigt die Vorschau zunächst */
const PREVIEW_ROWS = 30;

type CategoryState = { include: boolean; color: TodoColor | null; reminderText: string };

const dayLabel = (day: string) => formatShortDate.format(fromIsoDate(day));

/**
 * Einstellungen › Haushalt verwalten › Datenimport: ICS-Dateien (Müllabfuhr, Feiertage,
 * Geburtstage, Vereine …). Datei wählen, einstellen (Termine oder Aufgaben, ganztägig,
 * Vergangenes, Erinnerungen, Kategorien mit Farbe und Erinnerungstext), die Vorschau prüfen
 * und erst dann importieren. Erneutes Importieren derselben Datei legt nichts doppelt an.
 */
export function ImportPage() {
  const sources = useImportSources();
  const preview = useIcsPreview();
  const commit = useIcsImport();
  const fileInput = useRef<HTMLInputElement>(null);

  const [file, setFile] = useState<{ name: string; content: string } | null>(null);
  const [fileError, setFileError] = useState<Error | null>(null);
  const [sourceName, setSourceName] = useState('');
  const [target, setTarget] = useState<'event' | 'task' | 'both'>('event');
  const [allDay, setAllDay] = useState(false);
  const [includePast, setIncludePast] = useState(false);
  const [updateChanged, setUpdateChanged] = useState(true);
  const [reminders, setReminders] = useState<ReminderInput[]>([]);
  const [categories, setCategories] = useState<Record<string, CategoryState>>({});
  const [showAll, setShowAll] = useState(false);
  const [result, setResult] = useState<IcsImportResult | null>(null);
  const [data, setData] = useState<IcsPreview | null>(null);

  const config: IcsImportInput | null = file
    ? {
        content: file.content,
        fileName: file.name,
        sourceName: sourceName.trim() || file.name.replace(/\.ics$/i, ''),
        target,
        allDay,
        includePast,
        updateChanged,
        reminders,
        categories: Object.entries(categories).map(([key, c]): IcsCategoryConfig => ({
          key,
          include: c.include,
          color: c.color,
          reminderText: c.reminderText.trim() || null,
        })),
      }
    : null;

  // Vorschau nach jeder Änderung (kurz verzögert); sie schreibt nichts
  const configKey = config ? JSON.stringify({ ...config, content: config.content.length }) : '';
  const latest = useRef(config);
  useEffect(() => {
    latest.current = config;
  });
  const { mutate: runPreview } = preview;
  useEffect(() => {
    if (!configKey) return;
    const timer = setTimeout(() => {
      const current = latest.current;
      if (!current) return;
      runPreview(current, {
        onSuccess: (next) => {
          setData(next);
          // Neue Kategorien: mitnehmen, mit vorgeschlagener Farbe
          setCategories((known) => {
            const missing = next.categories.filter((c) => !(c.key in known));
            if (missing.length === 0) return known;
            const added = { ...known };
            for (const c of missing) {
              added[c.key] = { include: true, color: c.suggestedColor, reminderText: '' };
            }
            return added;
          });
        },
      });
    }, 300);
    return () => clearTimeout(timer);
  }, [configKey, runPreview]);

  async function onFile(event: ChangeEvent<HTMLInputElement>) {
    const chosen = event.target.files?.[0];
    event.target.value = '';
    if (!chosen) return;
    setResult(null);
    setData(null);
    setCategories({});
    if (chosen.size > ICS_MAX_BYTES) {
      setFile(null);
      setFileError(new Error('Die Datei ist zu groß (höchstens 2 MB).'));
      return;
    }
    const content = await chosen.text();
    if (!/BEGIN:VCALENDAR/i.test(content)) {
      setFile(null);
      setFileError(new Error('Das ist keine ICS-Kalenderdatei.'));
      return;
    }
    setFileError(null);
    setFile({ name: chosen.name, content });
    setSourceName(chosen.name.replace(/\.ics$/i, ''));
  }

  function setCategory(key: string, patch: Partial<CategoryState>) {
    setCategories((all) => ({
      ...all,
      [key]: { include: true, color: null, reminderText: '', ...all[key], ...patch },
    }));
  }

  const counts = data?.counts;
  const toWrite = counts ? counts.new + (updateChanged ? counts.changed : 0) : 0;
  const entries = data ? (showAll ? data.entries : data.entries.slice(0, PREVIEW_ROWS)) : [];

  return (
    <div className="page-content">
      <Section title="Kalenderdatei (ICS)">
        <p className="muted">
          Zum Beispiel Müllabfuhr, Feiertage, Geburtstage oder Vereinstermine. Vor dem Import siehst
          du eine Vorschau; erneutes Importieren legt nichts doppelt an.
        </p>
        <input
          ref={fileInput}
          type="file"
          accept=".ics,text/calendar"
          className="visually-hidden"
          onChange={(e) => void onFile(e)}
        />
        <ListGroup>
          <ActionRow icon={FileArrowUpIcon} onClick={() => fileInput.current?.click()}>
            {file ? `${file.name} – andere Datei wählen` : 'ICS-Datei wählen'}
          </ActionRow>
        </ListGroup>
        <FormError error={fileError} />
        {result && !file && (
          <Notice tone="success">
            Importiert: {result.created} neu, {result.updated} aktualisiert, {result.unchanged}{' '}
            unverändert.
          </Notice>
        )}
      </Section>

      {file && (
        <Section title="Einstellungen">
          <ListGroup>
            <Field
              label="Name der Quelle"
              value={sourceName}
              maxLength={100}
              placeholder={data?.calendarName ?? 'z. B. Müllabfuhr 2027'}
              onChange={(e) => setSourceName(e.target.value)}
            />
            <SwitchRow label="Alle ganztägig anlegen" checked={allDay} onChange={setAllDay} />
            <SwitchRow
              label="Vergangene Einträge übernehmen"
              checked={includePast}
              onChange={setIncludePast}
            />
          </ListGroup>
          <FormGroup label="Anlegen als">
            <ListGroup role="radiogroup" aria-label="Anlegen als">
              {(['event', 'task', 'both'] as const).map((t) => (
                <OptionRow
                  key={t}
                  label={TARGET_LABELS[t]}
                  detail={TARGET_HINTS[t]}
                  selected={target === t}
                  onClick={() => setTarget(t)}
                />
              ))}
            </ListGroup>
          </FormGroup>
          <FormGroup label="Erinnerungen">
            <ReminderEditor
              anchor={allDay ? 'day' : 'timed'}
              value={reminders}
              onChange={setReminders}
              textPlaceholder="Eigener Text (sonst je Kategorie oder Titel)"
            />
          </FormGroup>
        </Section>
      )}

      {file && data && data.categories.length > 0 && (
        <Section title="Kategorien">
          <ListGroup as="ul">
            {data.categories.map((c) => {
              const state = categories[c.key] ?? {
                include: true,
                color: c.suggestedColor,
                reminderText: '',
              };
              return (
                <li key={c.key}>
                  <SwitchRow
                    label={
                      <>
                        <span
                          className="color-dot"
                          data-color={state.color ?? 'none'}
                          aria-hidden
                        />
                        {c.key}
                      </>
                    }
                    detail={c.count === 1 ? '1 Eintrag' : `${c.count} Einträge`}
                    switchLabel={`${c.key} importieren`}
                    checked={state.include}
                    onChange={(include) => setCategory(c.key, { include })}
                  />
                  {state.include && (
                    <>
                      <div className="list-row">
                        <ColorSwatches
                          label={`Farbe für ${c.key}`}
                          value={state.color}
                          onChange={(color) => setCategory(c.key, { color })}
                        />
                      </div>
                      {reminders.length > 0 && (
                        <input
                          className="list-row text-row"
                          autoComplete="off"
                          aria-label={`Erinnerungstext für ${c.key}`}
                          placeholder={`Erinnerungstext (sonst „${c.key}“)`}
                          maxLength={200}
                          value={state.reminderText}
                          onChange={(e) => setCategory(c.key, { reminderText: e.target.value })}
                        />
                      )}
                    </>
                  )}
                </li>
              );
            })}
          </ListGroup>
        </Section>
      )}

      {file && (
        <Section
          title="Vorschau"
          action={
            data && !showAll && data.entries.length > PREVIEW_ROWS ? (
              <button type="button" className="text-button" onClick={() => setShowAll(true)}>
                Alle {data.entries.length}
              </button>
            ) : undefined
          }
        >
          <FormError error={preview.error} />
          {counts && (
            <p className="muted">
              {[
                ...(['new', 'changed', 'unchanged', 'past', 'excluded'] as const)
                  .filter((s) => counts[s] > 0)
                  .map((s) => `${STATUS_LABELS[s]}: ${counts[s]}`),
                ...(counts.invalid > 0 ? [`Nicht lesbar: ${counts.invalid}`] : []),
              ].join(' · ')}
            </p>
          )}

          {data?.problems.map((p, i) => (
            <Notice key={i} tone="warning">
              <strong>{p.title}</strong> {p.message}
            </Notice>
          ))}

          {entries.length > 0 && (
            <ListGroup as="ul">
              {entries.map((e) => (
                <li key={e.key}>
                  <ListRow
                    // Nichts zu tun (vorhanden, vergangen, ausgelassen): zurückhaltend
                    className={e.status === 'new' || e.status === 'changed' ? undefined : 'quiet'}
                    overline={
                      <span className="row-time">
                        {dayLabel(e.date)},{' '}
                        {e.startMinute === null ? 'ganztägig' : minuteToTime(e.startMinute)}
                      </span>
                    }
                    label={
                      <>
                        <span className="color-dot" data-color={e.color ?? 'none'} aria-hidden />
                        {e.title}
                      </>
                    }
                    detail={
                      e.reminders.length > 0 && (
                        <>
                          <BellIcon className="icon-xs" aria-hidden />{' '}
                          {e.reminders
                            .map(
                              (r) =>
                                `${dayLabel(r.fireDate)}${r.fireMinute === null ? '' : ` ${minuteToTime(r.fireMinute)}`}: ${r.text}`,
                            )
                            .join(' · ')}
                        </>
                      )
                    }
                    value={
                      <span className={e.status === 'new' ? 'badge accent' : 'badge'}>
                        {STATUS_LABELS[e.status]}
                      </span>
                    }
                  />
                </li>
              ))}
            </ListGroup>
          )}
          {data?.truncated && (
            <Notice>
              Die Datei enthält mehr Einträge, als angezeigt bzw. übernommen werden können.
            </Notice>
          )}

          {counts && counts.changed > 0 && (
            <ListGroup>
              <SwitchRow
                label="Geänderte Einträge aktualisieren"
                detail="Nur Titel, Zeit, Ort und Notiz – Erledigt und Erinnerungen bleiben."
                checked={updateChanged}
                onChange={setUpdateChanged}
              />
            </ListGroup>
          )}

          <FormError error={commit.error} />
          <button
            type="button"
            className="button block"
            disabled={!config || !data || toWrite === 0 || commit.isPending || preview.isPending}
            onClick={() =>
              config &&
              commit.mutate(config, {
                onSuccess: (r) => {
                  setResult(r);
                  setData(null);
                  setFile(null);
                },
              })
            }
          >
            {toWrite === 0
              ? 'Nichts zu importieren'
              : `${toWrite} ${toWrite === 1 ? 'Eintrag' : 'Einträge'} importieren`}
          </button>
        </Section>
      )}

      {sources.data && sources.data.length > 0 && (
        <Section title="Bisherige Importe">
          <ListGroup as="ul">
            {sources.data.map((s) => (
              <li key={s.id}>
                <ListRow
                  label={s.name}
                  detail={[
                    s.events ? `${s.events} Termine` : null,
                    s.todos ? `${s.todos} Aufgaben` : null,
                    `zuletzt ${formatShortDate.format(new Date(s.lastImportedAt))}`,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                />
              </li>
            ))}
          </ListGroup>
        </Section>
      )}
    </div>
  );
}
