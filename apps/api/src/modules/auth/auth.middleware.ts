/**
 * Authentication of Express routes: by the session cookie (web app), or by a device token (browser extension).
 *
 * @module
 */
import type { CookieOptions, Request, RequestHandler } from "express";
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

/** The device token of an `Authorization: Bearer <token>` header, if any. */
export const bearerToken = (req: Request): string | undefined => {
  const match = /^Bearer\s+(\S+)$/i.exec(req.get("authorization") ?? "");
  return match?.[1];
};

/**
 * Middleware that requires a valid device token (`Authorization: Bearer`) or session cookie, and exposes the account
 * as `res.locals.auth`. A request with a device token is judged on it alone, even if it also carries a cookie.
 *
 * @throws {@link HttpError} 401 `unauthenticated` if there is no valid device token or session.
 *
 * @example
 * ```ts
 * router.get("/me", requireAuth(service), (_req, res) => { res.json(res.locals.auth); });
 * ```
 */
export const requireAuth =
  (service: AuthService): RequestHandler =>
  async (req, res, next) => {
    const device = bearerToken(req);
    const session = sessionToken(req.cookies as Record<string, unknown> | undefined);
    const auth =
      device !== undefined
        ? await service.authenticateDevice(device)
        : session === undefined
          ? null
          : await service.authenticate(session);
    if (!auth) {
      next(new HttpError(401, "unauthenticated"));
      return;
    }
    res.locals.auth = auth;
    next();
  };
