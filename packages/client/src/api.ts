/**
 * Client of the Jobist API. The web app reaches it on its own origin under /api, with the session cookie; the browser
 * extension on the user's server, with a device token (Authorization: Bearer).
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

export interface ApiOptions {
  /** Where the API is: `/api` for the web app, `https://jobist.example.com/api` for the extension. */
  baseUrl: string;
  /** `same-origin` sends the session cookie (web app); `omit` never does (extension: the device token is enough). */
  credentials?: RequestCredentials;
  /** Device token, sent as `Authorization: Bearer`. */
  deviceToken?: string;
}

/** The calls of an API client. Errors: {@link ApiError} for an error answer, `TypeError` when nothing answers. */
export interface Api {
  /** Sends a `GET` and returns the JSON response. */
  get<T>(path: string): Promise<T>;
  /** Sends a JSON `POST` and returns the JSON response (or `undefined` for a 204). */
  post<T>(path: string, body?: unknown): Promise<T>;
  /** Sends a JSON `PUT` and returns the JSON response. */
  put<T>(path: string, body: unknown): Promise<T>;
  /** Sends a `DELETE`. */
  del(path: string): Promise<void>;
}

export const createApi = ({ baseUrl, credentials = 'same-origin', deviceToken }: ApiOptions): Api => {
  const request = async <T>(method: string, path: string, body?: unknown): Promise<T> => {
    const headers: Record<string, string> = {};
    if (deviceToken !== undefined) headers.Authorization = `Bearer ${deviceToken}`;
    if (body !== undefined) headers['content-type'] = 'application/json';
    const res = await fetch(`${baseUrl}${path}`, {
      method,
      credentials,
      headers,
      ...(body !== undefined && { body: JSON.stringify(body) }),
    });
    if (!res.ok) {
      const data = (await res.json().catch(() => null)) as { message?: string } | null;
      throw new ApiError(res.status, data?.message ?? res.statusText);
    }
    return (res.status === 204 ? undefined : await res.json()) as T;
  };
  return {
    get: (path) => request('GET', path),
    post: (path, body) => request('POST', path, body),
    put: (path, body) => request('PUT', path, body),
    del: (path) => request('DELETE', path),
  };
};
