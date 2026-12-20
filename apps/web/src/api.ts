/** Fehler der API mit verständlicher Meldung (kommt auf Deutsch vom Backend). */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function errorMessage(res: Response): Promise<string> {
  try {
    const body = (await res.json()) as { message?: unknown };
    if (typeof body.message === 'string') return body.message;
    if (Array.isArray(body.message) && typeof body.message[0] === 'string') return body.message[0];
  } catch {
    // keine JSON-Antwort
  }
  return res.status >= 500
    ? 'Der Server ist gerade nicht erreichbar. Bitte später erneut versuchen.'
    : 'Das hat leider nicht geklappt.';
}

/**
 * Ruft die eigene API auf (gleiche Domain, Session-Cookie wird automatisch mitgeschickt).
 * Schreibende Anfragen senden immer JSON, das verlangt der CSRF-Schutz im Backend.
 */
export async function api<T>(
  path: string,
  options: { method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'; body?: unknown } = {},
): Promise<T> {
  const method = options.method ?? 'GET';
  const res = await fetch(`/api${path}`, {
    method,
    credentials: 'same-origin',
    headers: method === 'GET' ? undefined : { 'content-type': 'application/json' },
    body: method === 'GET' ? undefined : JSON.stringify(options.body ?? {}),
  });
  if (!res.ok) throw new ApiError(res.status, await errorMessage(res));
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}
