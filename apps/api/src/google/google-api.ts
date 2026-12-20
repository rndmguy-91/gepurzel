/**
 * Schlanker Zugriff auf Google OAuth und die Google Calendar API über fetch, ohne SDK.
 * Doku: https://developers.google.com/identity/protocols/oauth2/web-server
 *       https://developers.google.com/calendar/api/v3/reference/events
 */

const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const REVOKE_URL = 'https://oauth2.googleapis.com/revoke';
const CALENDAR_URL = 'https://www.googleapis.com/calendar/v3/calendars';

/** Lesen und Schreiben von Terminen, dazu die E-Mail-Adresse zur Anzeige. */
export const GOOGLE_SCOPES = ['openid', 'email', 'https://www.googleapis.com/auth/calendar.events'];

export type GoogleCredentials = { clientId: string; clientSecret: string; redirectUrl: string };

/** Google hat die Verbindung widerrufen oder das Token ist abgelaufen: neu verbinden nötig. */
export class GoogleAuthError extends Error {}

export type GoogleEventTime = { dateTime?: string; date?: string; timeZone?: string };
export type GoogleEvent = {
  id: string;
  status?: string;
  summary?: string;
  description?: string;
  location?: string;
  start?: GoogleEventTime;
  end?: GoogleEventTime;
};

export type EventFields = {
  title: string;
  notes: string | null;
  location: string | null;
  startsAt: Date;
  endsAt: Date;
  allDay: boolean;
};

type Fetch = typeof fetch;

export function buildAuthUrl(credentials: GoogleCredentials, state: string): string {
  const params = new URLSearchParams({
    client_id: credentials.clientId,
    redirect_uri: credentials.redirectUrl,
    response_type: 'code',
    scope: GOOGLE_SCOPES.join(' '),
    // offline + consent: Google liefert ein Refresh-Token, mit dem die App dauerhaft
    // ohne erneute Anmeldung auf den Kalender zugreifen kann
    access_type: 'offline',
    prompt: 'consent',
    include_granted_scopes: 'true',
    state,
  });
  return `${AUTH_URL}?${params.toString()}`;
}

async function tokenRequest(body: Record<string, string>, fetchFn: Fetch) {
  const res = await fetchFn(TOKEN_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(body).toString(),
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, string | undefined>;
  if (!res.ok) {
    if (data['error'] === 'invalid_grant') {
      throw new GoogleAuthError('Die Google-Verbindung ist abgelaufen. Bitte neu verbinden.');
    }
    throw new Error(`Google-Anmeldung fehlgeschlagen (${res.status} ${data['error'] ?? ''})`);
  }
  return data;
}

export async function exchangeCode(
  credentials: GoogleCredentials,
  code: string,
  fetchFn: Fetch = fetch,
): Promise<{ refreshToken: string; accessToken: string; email: string }> {
  const data = await tokenRequest(
    {
      code,
      client_id: credentials.clientId,
      client_secret: credentials.clientSecret,
      redirect_uri: credentials.redirectUrl,
      grant_type: 'authorization_code',
    },
    fetchFn,
  );
  if (!data['refresh_token'] || !data['access_token']) {
    throw new Error('Google hat kein dauerhaftes Zugangstoken geliefert. Bitte erneut verbinden.');
  }
  return {
    refreshToken: data['refresh_token'],
    accessToken: data['access_token'],
    email: emailFromIdToken(data['id_token']),
  };
}

/** Das ID-Token kommt direkt von Google über TLS; hier wird nur die E-Mail ausgelesen. */
export function emailFromIdToken(idToken: string | undefined): string {
  const payload = idToken?.split('.')[1];
  if (!payload) return '';
  try {
    const claims = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      email?: string;
    };
    return claims.email ?? '';
  } catch {
    return '';
  }
}

export async function refreshAccessToken(
  credentials: GoogleCredentials,
  refreshToken: string,
  fetchFn: Fetch = fetch,
): Promise<string> {
  const data = await tokenRequest(
    {
      refresh_token: refreshToken,
      client_id: credentials.clientId,
      client_secret: credentials.clientSecret,
      grant_type: 'refresh_token',
    },
    fetchFn,
  );
  if (!data['access_token']) throw new Error('Google hat kein Zugangstoken geliefert');
  return data['access_token'];
}

export async function revokeToken(token: string, fetchFn: Fetch = fetch): Promise<void> {
  await fetchFn(REVOKE_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ token }).toString(),
  }).catch(() => undefined);
}

async function calendarRequest<T>(
  accessToken: string,
  url: string,
  init: RequestInit,
  fetchFn: Fetch,
): Promise<T | undefined> {
  const res = await fetchFn(url, {
    ...init,
    headers: {
      authorization: `Bearer ${accessToken}`,
      ...(init.body ? { 'content-type': 'application/json' } : {}),
    },
  });
  if (res.status === 401)
    throw new GoogleAuthError('Google hat den Zugriff abgelehnt. Bitte neu verbinden.');
  if (res.status === 404 || res.status === 410) return undefined;
  if (!res.ok) throw new Error(`Google Kalender antwortet mit ${res.status}`);
  if (res.status === 204) return undefined;
  return (await res.json()) as T;
}

/** Alle Termine im Zeitraum, Serientermine bereits in Einzeltermine aufgelöst. */
export async function listEvents(
  accessToken: string,
  calendarId: string,
  timeMin: Date,
  timeMax: Date,
  fetchFn: Fetch = fetch,
): Promise<GoogleEvent[]> {
  const events: GoogleEvent[] = [];
  let pageToken: string | undefined;
  do {
    const params = new URLSearchParams({
      timeMin: timeMin.toISOString(),
      timeMax: timeMax.toISOString(),
      singleEvents: 'true',
      orderBy: 'startTime',
      maxResults: '2500',
      ...(pageToken ? { pageToken } : {}),
    });
    const page = await calendarRequest<{ items?: GoogleEvent[]; nextPageToken?: string }>(
      accessToken,
      `${CALENDAR_URL}/${encodeURIComponent(calendarId)}/events?${params.toString()}`,
      { method: 'GET' },
      fetchFn,
    );
    events.push(...(page?.items ?? []));
    pageToken = page?.nextPageToken;
  } while (pageToken);
  return events;
}

/** Zeitzonen-Versatz (in ms) einer Zeitzone zu einem Zeitpunkt. */
function timeZoneOffset(date: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(date);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  const asUtc = Date.UTC(
    get('year'),
    get('month') - 1,
    get('day'),
    get('hour'),
    get('minute'),
    get('second'),
  );
  return asUtc - date.getTime();
}

/** Mitternacht eines Kalendertags (YYYY-MM-DD) in der angegebenen Zeitzone. */
export function zonedMidnight(day: string, timeZone: string): Date {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  const guess = Date.UTC(y, m - 1, d);
  const first = guess - timeZoneOffset(new Date(guess), timeZone);
  // zweiter Schritt für Tage mit Zeitumstellung
  return new Date(guess - timeZoneOffset(new Date(first), timeZone));
}

/** Kalendertag (YYYY-MM-DD) eines Zeitpunkts in der angegebenen Zeitzone. */
export function zonedDay(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone }).format(date);
}

/** Wandelt einen Google-Termin in die Felder der App. Abgesagte Termine liefern null. */
export function fromGoogleEvent(event: GoogleEvent, timeZone: string): EventFields | null {
  if (event.status === 'cancelled' || !event.start || !event.end) return null;
  const allDay = Boolean(event.start.date && !event.start.dateTime);
  const startsAt = allDay
    ? zonedMidnight(event.start.date!, timeZone)
    : new Date(event.start.dateTime ?? '');
  const endsAt = allDay
    ? zonedMidnight(event.end.date!, timeZone)
    : new Date(event.end.dateTime ?? '');
  if (Number.isNaN(startsAt.getTime()) || Number.isNaN(endsAt.getTime())) return null;
  return {
    title: event.summary?.trim() || '(Ohne Titel)',
    notes: event.description ?? null,
    location: event.location ?? null,
    startsAt,
    endsAt,
    allDay,
  };
}

/** Wandelt einen Termin der App in das Format der Google API. */
export function toGoogleEvent(fields: EventFields, timeZone: string): Omit<GoogleEvent, 'id'> {
  const base = {
    summary: fields.title,
    ...(fields.notes ? { description: fields.notes } : {}),
    ...(fields.location ? { location: fields.location } : {}),
  };
  if (fields.allDay) {
    return {
      ...base,
      start: { date: zonedDay(fields.startsAt, timeZone) },
      end: { date: zonedDay(fields.endsAt, timeZone) },
    };
  }
  return {
    ...base,
    start: { dateTime: fields.startsAt.toISOString(), timeZone },
    end: { dateTime: fields.endsAt.toISOString(), timeZone },
  };
}

export async function insertEvent(
  accessToken: string,
  calendarId: string,
  event: Omit<GoogleEvent, 'id'>,
  fetchFn: Fetch = fetch,
): Promise<GoogleEvent> {
  const created = await calendarRequest<GoogleEvent>(
    accessToken,
    `${CALENDAR_URL}/${encodeURIComponent(calendarId)}/events`,
    { method: 'POST', body: JSON.stringify(event) },
    fetchFn,
  );
  if (!created) throw new Error('Google hat den Termin nicht angelegt');
  return created;
}

export async function patchEvent(
  accessToken: string,
  calendarId: string,
  eventId: string,
  event: Omit<GoogleEvent, 'id'>,
  fetchFn: Fetch = fetch,
): Promise<void> {
  await calendarRequest(
    accessToken,
    `${CALENDAR_URL}/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(eventId)}`,
    { method: 'PATCH', body: JSON.stringify(event) },
    fetchFn,
  );
}

export async function deleteEvent(
  accessToken: string,
  calendarId: string,
  eventId: string,
  fetchFn: Fetch = fetch,
): Promise<void> {
  await calendarRequest(
    accessToken,
    `${CALENDAR_URL}/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(eventId)}`,
    { method: 'DELETE' },
    fetchFn,
  );
}
