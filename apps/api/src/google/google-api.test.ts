import { describe, expect, it, vi } from 'vitest';
import {
  buildAuthUrl,
  emailFromIdToken,
  exchangeCode,
  fromGoogleEvent,
  GoogleAuthError,
  listEvents,
  refreshAccessToken,
  toGoogleEvent,
  zonedMidnight,
} from './google-api';

const credentials = {
  clientId: 'client',
  clientSecret: 'secret',
  redirectUrl: 'http://localhost:5173/api/integrations/google/callback',
};
const tz = 'Europe/Berlin';

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

describe('Google OAuth', () => {
  it('fordert dauerhaften Zugriff (Refresh-Token) an', () => {
    const url = new URL(buildAuthUrl(credentials, 'state-123'));
    expect(url.searchParams.get('access_type')).toBe('offline');
    expect(url.searchParams.get('prompt')).toBe('consent');
    expect(url.searchParams.get('state')).toBe('state-123');
    expect(url.searchParams.get('scope')).toContain('calendar.events');
  });

  it('liest die E-Mail aus dem ID-Token', () => {
    const payload = Buffer.from(JSON.stringify({ email: 'a@example.com' })).toString('base64url');
    expect(emailFromIdToken(`x.${payload}.y`)).toBe('a@example.com');
    expect(emailFromIdToken(undefined)).toBe('');
  });

  it('verlangt beim Verbinden ein Refresh-Token', async () => {
    const fetchFn = vi.fn().mockResolvedValue(jsonResponse({ access_token: 'a' }));
    await expect(exchangeCode(credentials, 'code', fetchFn)).rejects.toThrow('dauerhaftes');
  });

  it('meldet abgelaufene Verbindungen als GoogleAuthError', async () => {
    const fetchFn = vi.fn().mockResolvedValue(jsonResponse({ error: 'invalid_grant' }, 400));
    await expect(refreshAccessToken(credentials, 'r', fetchFn)).rejects.toBeInstanceOf(
      GoogleAuthError,
    );
  });
});

describe('Google Termine', () => {
  it('lädt alle Seiten', async () => {
    const fetchFn = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ items: [{ id: '1' }], nextPageToken: 'p2' }))
      .mockResolvedValueOnce(jsonResponse({ items: [{ id: '2' }] }));
    const events = await listEvents('token', 'primary', new Date(), new Date(), fetchFn);
    expect(events.map((e) => e.id)).toEqual(['1', '2']);
    expect(String(fetchFn.mock.calls[1]?.[0])).toContain('pageToken=p2');
  });

  it('übernimmt Termine mit Uhrzeit und ganztägige Termine in der richtigen Zeitzone', () => {
    const timed = fromGoogleEvent(
      {
        id: '1',
        summary: 'Zahnarzt',
        start: { dateTime: '2026-12-21T09:00:00+01:00' },
        end: { dateTime: '2026-12-21T10:00:00+01:00' },
      },
      tz,
    );
    expect(timed?.startsAt.toISOString()).toBe('2026-12-21T08:00:00.000Z');
    expect(timed?.allDay).toBe(false);

    const allDay = fromGoogleEvent(
      { id: '2', start: { date: '2026-07-01' }, end: { date: '2026-07-02' } },
      tz,
    );
    expect(allDay?.allDay).toBe(true);
    expect(allDay?.title).toBe('(Ohne Titel)');
    // Sommerzeit: Mitternacht in Berlin = 22:00 UTC am Vortag
    expect(allDay?.startsAt.toISOString()).toBe('2026-06-30T22:00:00.000Z');
  });

  it('lässt abgesagte Termine weg', () => {
    expect(fromGoogleEvent({ id: '1', status: 'cancelled' }, tz)).toBeNull();
  });

  it('überträgt ganztägige Termine als Datum zurück', () => {
    const event = toGoogleEvent(
      {
        title: 'Urlaub',
        notes: null,
        location: null,
        startsAt: zonedMidnight('2026-12-24', tz),
        endsAt: zonedMidnight('2026-12-27', tz),
        allDay: true,
      },
      tz,
    );
    expect(event.start).toEqual({ date: '2026-12-24' });
    expect(event.end).toEqual({ date: '2026-12-27' });
  });
});
