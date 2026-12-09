/**
 * Minimal client for the Jobist API, served under `/api` (nginx in production, Vite proxy in development).
 */

/** Error returned by the API: HTTP status and machine-readable code (e.g. `invalid_credentials`). */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
  ) {
    super(code);
  }
}

/** Sends a JSON `POST` and returns the JSON response (or `undefined` for a 204). */
export async function post<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`/api${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
    credentials: 'same-origin',
  });
  if (!res.ok) {
    const data = (await res.json().catch(() => null)) as { message?: string } | null;
    throw new ApiError(res.status, data?.message ?? res.statusText);
  }
  return (res.status === 204 ? undefined : await res.json()) as T;
}
