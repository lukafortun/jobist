/**
 * Session authentication for Express routes.
 *
 * @module
 */
import type { CookieOptions, RequestHandler } from "express";
import { HttpError } from "../../lib/http-error";
import type { AuthContext, AuthService } from "./auth.service";

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace -- Augments Express's own declarations.
  namespace Express {
    interface Locals {
      /** Set by {@link requireAuth}: only defined in routes that use it. */
      auth: AuthContext;
    }
  }
}

/** Name of the cookie that holds the session token. */
export const SESSION_COOKIE = "session";

/** Options of the session cookie. `clearCookie` needs the same ones (except `expires`) to remove it. */
export const sessionCookieOptions = (secure: boolean): CookieOptions => ({
  httpOnly: true,
  secure,
  sameSite: "strict",
  path: "/",
});

/** Reads the session token from the request cookies (requires `cookie-parser`). */
export const sessionToken = (cookies: Record<string, unknown> | undefined): string | undefined => {
  const token = cookies?.[SESSION_COOKIE];
  return typeof token === "string" ? token : undefined;
};

/**
 * Middleware that requires a valid session cookie, and exposes the account as `res.locals.auth`.
 *
 * @throws {@link HttpError} 401 `unauthenticated` if the cookie is missing, malformed, unknown, or expired.
 *
 * @example
 * ```ts
 * router.get("/me", requireAuth(service), (_req, res) => { res.json(res.locals.auth); });
 * ```
 */
export const requireAuth =
  (service: AuthService): RequestHandler =>
  async (req, res, next) => {
    const token = sessionToken(req.cookies as Record<string, unknown> | undefined);
    const auth = token === undefined ? null : await service.authenticate(token);
    if (!auth) {
      next(new HttpError(401, "unauthenticated"));
      return;
    }
    res.locals.auth = auth;
    next();
  };
