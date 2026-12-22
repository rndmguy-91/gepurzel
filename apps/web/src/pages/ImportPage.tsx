import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { BellIcon, FileArrowUpIcon, WarningCircleIcon } from '@phosphor-icons/react';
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
import { FormError } from '../components/FormError';
import { ReminderEditor } from '../components/ReminderEditor';
import { useIcsImport, useIcsPreview, useImportSources } from '../data/hooks';
import { formatShortDate, fromIsoDate } from '../lib/dates';
import { plainLabel } from '../lib/noAutofill';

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
    <div className="account-page import-page">
      <section className="section">
        <h2 className="section-title">Kalenderdatei (ICS)</h2>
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
        <button
          type="button"
          className="button secondary block"
          onClick={() => fileInput.current?.click()}
        >
          <FileArrowUpIcon className="icon-md" aria-hidden />
          {file ? `${file.name} – andere Datei wählen` : 'ICS-Datei wählen'}
        </button>
        <FormError error={fileError} />
      </section>

      {file && (
        <section className="section import-settings">
          <h2 className="section-title">Einstellungen</h2>
          <label className="field">
            <span>{plainLabel('Name der Quelle')}</span>
            <input
              autoComplete="off"
              value={sourceName}
              maxLength={100}
              placeholder={data?.calendarName ?? 'z. B. Müllabfuhr 2027'}
              onChange={(e) => setSourceName(e.target.value)}
            />
          </label>

          <div className="field">
            <span>Anlegen als</span>
            <div className="chips" role="group" aria-label="Anlegen als">
              {(['event', 'task', 'both'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  className={target === t ? 'chip selected' : 'chip'}
                  aria-pressed={target === t}
                  onClick={() => setTarget(t)}
                >
                  {TARGET_LABELS[t]}
                </button>
              ))}
            </div>
            <small className="field-hint">{TARGET_HINTS[target]}</small>
          </div>

          <label className="switch-row">
            <span>Alle ganztägig anlegen</span>
            <input
              type="checkbox"
              role="switch"
              className="switch"
              checked={allDay}
              onChange={(e) => setAllDay(e.target.checked)}
            />
          </label>
          <label className="switch-row">
            <span>Vergangene Einträge übernehmen</span>
            <input
              type="checkbox"
              role="switch"
              className="switch"
              checked={includePast}
              onChange={(e) => setIncludePast(e.target.checked)}
            />
          </label>

          <ReminderEditor
            anchor={allDay ? 'day' : 'timed'}
            value={reminders}
            onChange={setReminders}
            textPlaceholder="Eigener Text (sonst je Kategorie oder Titel)"
          />
        </section>
      )}

      {file && data && data.categories.length > 0 && (
        <section className="section">
          <h2 className="section-title">Kategorien</h2>
          <ul className="import-categories">
            {data.categories.map((c) => {
              const state = categories[c.key] ?? {
                include: true,
                color: c.suggestedColor,
                reminderText: '',
              };
              return (
                <li
                  key={c.key}
                  className={state.include ? 'import-category' : 'import-category off'}
                >
                  <label className="switch-row">
                    <span>
                      <span className="color-dot" data-color={state.color ?? 'none'} aria-hidden />
                      {c.key}
                      <small> · {c.count}</small>
                    </span>
                    <input
                      type="checkbox"
                      role="switch"
                      className="switch"
                      aria-label={`${c.key} importieren`}
                      checked={state.include}
                      onChange={(e) => setCategory(c.key, { include: e.target.checked })}
                    />
                  </label>
                  {state.include && (
                    <>
                      <ColorSwatches
                        label={`Farbe für ${c.key}`}
                        value={state.color}
                        onChange={(color) => setCategory(c.key, { color })}
                      />
                      {reminders.length > 0 && (
                        <input
                          className="reminder-text"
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
          </ul>
        </section>
      )}

      {file && (
        <section className="section">
          <h2 className="section-title">Vorschau</h2>
          <FormError error={preview.error} />
          {counts && (
            <div className="import-counts">
              {(['new', 'changed', 'unchanged', 'past', 'excluded'] as const)
                .filter((s) => counts[s] > 0)
                .map((s) => (
                  <span key={s} className="tag" data-status={s}>
                    {STATUS_LABELS[s]}: {counts[s]}
                  </span>
                ))}
              {counts.invalid > 0 && (
                <span className="tag" data-status="invalid">
                  Nicht lesbar: {counts.invalid}
                </span>
              )}
            </div>
          )}

          {data && data.problems.length > 0 && (
            <ul className="import-problems">
              {data.problems.map((p, i) => (
                <li key={i}>
                  <WarningCircleIcon className="icon-sm" aria-hidden />
                  <span>
                    <strong>{p.title}</strong> {p.message}
                  </span>
                </li>
              ))}
            </ul>
          )}

          {entries.length > 0 && (
            <ul className="list import-entries">
              {entries.map((e) => (
                <li key={e.key}>
                  <div className={`list-row import-entry ${e.status}`}>
                    <span className="import-entry-date">
                      {dayLabel(e.date)}
                      <small>
                        {e.startMinute === null ? 'ganztägig' : minuteToTime(e.startMinute)}
                      </small>
                    </span>
                    <span className="list-row-text">
                      <span>
                        <span className="color-dot" data-color={e.color ?? 'none'} aria-hidden />
                        {e.title}
                      </span>
                      {e.reminders.length > 0 && (
                        <small>
                          <BellIcon className="icon-xs" aria-hidden />{' '}
                          {e.reminders
                            .map(
                              (r) =>
                                `${dayLabel(r.fireDate)}${r.fireMinute === null ? '' : ` ${minuteToTime(r.fireMinute)}`}: ${r.text}`,
                            )
                            .join(' · ')}
                        </small>
                      )}
                    </span>
                    <span className="tag">{STATUS_LABELS[e.status]}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
          {data && !showAll && data.entries.length > PREVIEW_ROWS && (
            <button type="button" className="section-link" onClick={() => setShowAll(true)}>
              Alle {data.entries.length} Einträge zeigen
            </button>
          )}
          {data?.truncated && (
            <small className="field-hint">
              Die Datei enthält mehr Einträge, als angezeigt bzw. übernommen werden können.
            </small>
          )}

          {counts && counts.changed > 0 && (
            <label className="switch-row">
              <span>
                Geänderte Einträge aktualisieren
                <small>Nur Titel, Zeit, Ort und Notiz – Erledigt und Erinnerungen bleiben.</small>
              </span>
              <input
                type="checkbox"
                role="switch"
                className="switch"
                checked={updateChanged}
                onChange={(e) => setUpdateChanged(e.target.checked)}
              />
            </label>
          )}

          <FormError error={commit.error} />
          {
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
          }
        </section>
      )}

      {result && !file && (
        <p className="hint import-result">
          Importiert: {result.created} neu, {result.updated} aktualisiert, {result.unchanged}{' '}
          unverändert.
        </p>
      )}

      {sources.data && sources.data.length > 0 && (
        <section className="section">
          <h2 className="section-title">Bisherige Importe</h2>
          <ul className="list">
            {sources.data.map((s) => (
              <li key={s.id}>
                <div className="list-row">
                  <span className="list-row-text">
                    {s.name}
                    <small>
                      {[
                        s.events ? `${s.events} Termine` : null,
                        s.todos ? `${s.todos} Aufgaben` : null,
                        `zuletzt ${formatShortDate.format(new Date(s.lastImportedAt))}`,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </small>
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
