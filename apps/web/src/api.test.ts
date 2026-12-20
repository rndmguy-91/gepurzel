import { afterEach, describe, expect, it, vi } from 'vitest';
import { api, ApiError } from './api';

afterEach(() => vi.unstubAllGlobals());

function mockFetch(response: Response) {
  const fn = vi.fn().mockResolvedValue(response);
  vi.stubGlobal('fetch', fn);
  return fn;
}

describe('api', () => {
  it('sendet schreibende Anfragen als JSON', async () => {
    const fetchMock = mockFetch(new Response(null, { status: 204 }));
    await api('/auth/logout', { method: 'POST' });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/api/auth/logout');
    expect(init.headers).toEqual({ 'content-type': 'application/json' });
    expect(init.body).toBe('{}');
  });

  it('übernimmt die Fehlermeldung des Servers', async () => {
    mockFetch(
      new Response(JSON.stringify({ message: 'E-Mail oder Passwort ist falsch' }), { status: 401 }),
    );
    await expect(api('/auth/login', { method: 'POST', body: {} })).rejects.toEqual(
      new ApiError(401, 'E-Mail oder Passwort ist falsch'),
    );
  });
});
