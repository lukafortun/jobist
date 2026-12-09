/**
 * @module
 */
import pino from 'pino';

/** Application logger. Requests are logged through it by `pino-http` (see `server.ts`), as `req.log`. */
export const logger = pino();
