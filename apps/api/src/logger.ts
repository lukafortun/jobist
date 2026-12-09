/**
 * @module
 */
import pino from 'pino';

/**
 * Paths censored in every log line: credentials sent in headers. `pino-http` logs request and response headers, so
 * without this, session tokens (cookie) and device tokens (authorization) would be written to the logs in clear.
 * Secrets in request bodies (keys, recovery tokens) are not concerned: bodies are not logged.
 */
export const REDACTED_PATHS = [
  'req.headers.cookie',
  'req.headers.authorization',
  'res.headers["set-cookie"]',
];

/** Application logger. Requests are logged through it by `pino-http` (see `server.ts`), as `req.log`. */
export const logger = pino({ redact: { paths: REDACTED_PATHS, censor: '[redacted]' } });
