import { useSearchParams } from 'react-router';
import { ArrowsClockwiseIcon, GoogleLogoIcon, LinkBreakIcon } from '@phosphor-icons/react';
import { FormError } from '../components/FormError';
import { useGoogleAction, useGoogleStatus } from '../data/hooks';

const FEEDBACK: Record<string, string> = {
  verbunden: 'Google Kalender ist verbunden. Termine werden ab jetzt automatisch abgeglichen.',
  abgebrochen: 'Die Verbindung mit Google wurde abgebrochen.',
  fehler: 'Die Verbindung mit Google hat nicht geklappt. Bitte erneut versuchen.',
};

const lastSync = new Intl.DateTimeFormat('de-DE', { dateStyle: 'short', timeStyle: 'short' });

/** Google Kalender verbinden: einmal anmelden, danach bleibt die Verbindung bestehen. */
export function GoogleSection() {
  const status = useGoogleStatus();
  const action = useGoogleAction();
  const [params, setParams] = useSearchParams();
  const feedback = FEEDBACK[params.get('google') ?? ''];
  const data = status.data;

  return (
    <section className="section">
      <h2 className="section-title">Google Kalender</h2>
      {feedback && (
        <p className="notice" role="status">
          {feedback}{' '}
          <button type="button" className="text-button" onClick={() => setParams({})}>
            OK
          </button>
        </p>
      )}

      {data && !data.configured && (
        <p className="muted">
          Die Google-Anbindung ist auf dem Server noch nicht eingerichtet. Die Schritte stehen in
          docs/GOOGLE-KALENDER.md.
        </p>
      )}

      {data?.configured && !data.connected && (
        <>
          <p className="muted">
            Einmal verbinden, danach werden deine Google-Termine automatisch übernommen. Eine
            erneute Anmeldung ist nicht nötig.
          </p>
          {/* Volle Seitennavigation: Google zeigt die Anmeldung, danach geht es hierher zurück */}
          <a className="button block" href="/api/integrations/google/connect">
            <GoogleLogoIcon className="icon-sm" weight="bold" aria-hidden />
            Mit Google verbinden
          </a>
        </>
      )}

      {data?.connected && (
        <>
          <ul className="list">
            <li>
              <div className="list-row">
                <GoogleLogoIcon aria-hidden />
                <span className="list-row-text">
                  {data.email || 'Verbunden'}
                  <small>
                    {data.error ??
                      (data.lastSyncedAt
                        ? `Zuletzt abgeglichen ${lastSync.format(new Date(data.lastSyncedAt))}`
                        : 'Noch nicht abgeglichen')}
                  </small>
                </span>
              </div>
            </li>
          </ul>
          <div className="button-row">
            <button
              type="button"
              className="button secondary"
              disabled={action.isPending}
              onClick={() => action.mutate('sync')}
            >
              <ArrowsClockwiseIcon className="icon-sm" aria-hidden />
              Jetzt abgleichen
            </button>
            <button
              type="button"
              className="button secondary"
              disabled={action.isPending}
              onClick={() => action.mutate('disconnect')}
            >
              <LinkBreakIcon className="icon-sm" aria-hidden />
              Trennen
            </button>
          </div>
          {data.error && (
            <a className="button block" href="/api/integrations/google/connect">
              Neu verbinden
            </a>
          )}
        </>
      )}
      <FormError error={action.error} />
    </section>
  );
}
