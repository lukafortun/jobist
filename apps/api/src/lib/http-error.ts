/**
 * @module
 */

/**
 * Error meant for the client. When a handler throws it, the error handler of `server.ts` replies
 * with its `statusCode` and a body of the form `{ statusCode, error, message }` (plus `details` if set).
 *
 * @example
 * ```ts
 * throw new HttpError(409, "account_exists");
 * ```
 */
export class HttpError extends Error {
  /**
   * @param statusCode - HTTP status of the response.
   * @param message - Machine-readable error code, returned as `message` in the body.
   * @param details - Optional extra information, returned as `details` in the body.
   */
  constructor(
    readonly statusCode: number,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
  }
}
