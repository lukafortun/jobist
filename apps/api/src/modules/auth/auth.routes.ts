/**
 * HTTP routes of the `/auth` module. Request bodies are validated by the schemas of
 * `auth.schemas.ts`; the logic lives in {@link AuthService}.
 *
 * @module
 */
import { Router, type RequestHandler } from "express";
import { validateBody } from "../../lib/validate";
import { bearerToken, requireAuth, SESSION_COOKIE, sessionCookieOptions, sessionToken } from "./auth.middleware";
import {
  ChangePasswordRequest,
  DeleteAccountRequest,
  DeviceLoginRequest,
  ForgotPasswordRequest,
  LoginRequest,
  PreloginRequest,
  RecoveryCompleteRequest,
  RecoveryRequest,
  RegisterRequest,
  VerifyEmailRequest,
} from "./auth.schemas";
import type { AuthService } from "./auth.service";

/** Options of {@link authRoutes}. */
export interface AuthRoutesOptions {
  service: AuthService;
  /** Sets the `Secure` flag on the session cookie (HTTPS only). */
  secureCookies: boolean;
  /**
   * Rate limit of the routes that do work (Argon2 hashing, emails, token checks): everything but `GET /me` and
   * `POST /logout`. Optional: no limit by default.
   */
  limit?: RequestHandler;
}

/**
 * Creates the router of the authentication routes:
 *
 * - `POST /prelogin`: email → salt and Argon2 parameters.
 * - `POST /register`: creates the account (201), or, with email verification on, sends a link (202).
 * - `POST /verify-email`: creates a pending account from the token of its link (201).
 * - `POST /login`: sets the `session` cookie and returns the password wrap.
 * - `POST /device-login`: for the browser extension: returns a device token (201) and the password wrap.
 * - `POST /forgot-password`: emails how to recover the account, if there is one (same answer if not).
 * - `POST /recovery`: returns a recovery token and the recovery wrap.
 * - `POST /recovery/complete`: replaces keys and wraps, revokes every session (204).
 * - `GET /me`: account of the current session or device and its password wrap (401 without one).
 * - `POST /change-password`: replaces the password, with the current one again; logs out everything else (204).
 * - `POST /delete-account`: deletes the account and everything it owns, with its password again (204).
 * - `POST /logout`: revokes the device token of the request, or deletes its session and clears the cookie (204).
 */
export const authRoutes = ({ service, secureCookies, limit = (_req, _res, next) => { next(); } }: AuthRoutesOptions) => {
  const router = Router();
  const cookieOptions = sessionCookieOptions(secureCookies);

  router.post("/prelogin", limit, validateBody(PreloginRequest), async (req, res) => {
    res.json(await service.prelogin(req.body.email));
  });

  router.post("/register", limit, validateBody(RegisterRequest), async (req, res) => {
    const result = await service.register(req.body);
    res.status("verificationSent" in result ? 202 : 201).json(result);
  });

  router.post("/verify-email", limit, validateBody(VerifyEmailRequest), async (req, res) => {
    res.status(201).json(await service.verifyEmail(req.body.token));
  });

  router.post("/login", limit, validateBody(LoginRequest), async (req, res) => {
    const { session, ...body } = await service.login(req.body.email, req.body.authKey, req.get("user-agent"));
    res.cookie(SESSION_COOKIE, session.token, { ...cookieOptions, expires: session.expiresAt });
    res.json(body);
  });

  router.post("/device-login", limit, validateBody(DeviceLoginRequest), async (req, res) => {
    res.status(201).json(await service.deviceLogin(req.body.email, req.body.authKey, req.body.deviceName));
  });

  router.post("/forgot-password", limit, validateBody(ForgotPasswordRequest), (req, res) => {
    res.json(service.forgotPassword(req.body.email, req.body.locale));
  });

  router.post("/recovery", limit, validateBody(RecoveryRequest), async (req, res) => {
    res.json(await service.startRecovery(req.body.email, req.body.recoveryAuthKey));
  });

  router.post("/recovery/complete", limit, validateBody(RecoveryCompleteRequest), async (req, res) => {
    await service.completeRecovery(req.body.recoveryToken, req.body);
    res.clearCookie(SESSION_COOKIE, cookieOptions).status(204).end();
  });

  router.get("/me", requireAuth(service), async (_req, res) => {
    res.json(await service.me(res.locals.auth));
  });

  router.post("/change-password", limit, requireAuth(service), validateBody(ChangePasswordRequest), async (req, res) => {
    const current = sessionToken(req.cookies as Record<string, unknown> | undefined);
    await service.changePassword(res.locals.auth, req.body, current);
    res.status(204).end();
  });

  router.post("/delete-account", limit, requireAuth(service), validateBody(DeleteAccountRequest), async (req, res) => {
    await service.deleteAccount(res.locals.auth.userId, req.body.authKey);
    res.clearCookie(SESSION_COOKIE, cookieOptions).status(204).end();
  });

  router.post("/logout", async (req, res) => {
    const device = bearerToken(req);
    if (device !== undefined) {
      await service.revokeDevice(device);
      res.status(204).end();
      return;
    }
    const token = sessionToken(req.cookies as Record<string, unknown> | undefined);
    if (token !== undefined) await service.logout(token);
    res.clearCookie(SESSION_COOKIE, cookieOptions).status(204).end();
  });

  return router;
};
