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

/** Sends a request (JSON body, if any) and returns the JSON response (or `undefined` for a 204). */
async function request<T>(method: 'GET' | 'POST' | 'PUT' | 'DELETE', path: string, body?: unknown): Promise<T> {
  const res = await fetch(`/api${path}`, {
    method,
    credentials: 'same-origin',
    ...(body === undefined ? {} : { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }),
  });
  if (!res.ok) {
    const data = (await res.json().catch(() => null)) as { message?: string } | null;
    throw new ApiError(res.status, data?.message ?? res.statusText);
  }
  return (res.status === 204 ? undefined : await res.json()) as T;
}

/** Sends a `GET` and returns the JSON response. */
export const get = <T>(path: string) => request<T>('GET', path);

/** Sends a JSON `POST` and returns the JSON response (or `undefined` for a 204). */
export const post = <T>(path: string, body: unknown) => request<T>('POST', path, body);

/** Sends a JSON `PUT` and returns the JSON response. */
export const put = <T>(path: string, body: unknown) => request<T>('PUT', path, body);

/** Sends a `DELETE`. */
export const del = (path: string) => request<undefined>('DELETE', path);
