/**
 * The web app's API client: on its own origin under /api (nginx in production, Vite proxy in development), with the
 * session cookie. The client itself is shared with the browser extension (@jobist/client).
 */
import { createApi } from '@jobist/client';

export { ApiError } from '@jobist/client';

export const api = createApi({ baseUrl: '/api', credentials: 'same-origin' });
