/**
 * Express application setup.
 *
 * @module
 */
import { STATUS_CODES } from "node:http";
import cookieParser from "cookie-parser";
import express, { type ErrorRequestHandler } from "express";
import { pinoHttp } from "pino-http";
import type { Config } from "./config/env";
import type { Db } from "./db/client";
import { HttpError } from "./lib/http-error";
import type { Mailer } from "./lib/mailer";
import { mountedOn, type Metrics } from "./lib/metrics";
import { limitMailer, perIpLimit } from "./lib/rate-limit";
import { logger } from "./logger";
import { applicationsRoutes } from "./modules/applications/applications.routes";
import { ApplicationsService } from "./modules/applications/applications.service";
import { requireAuth } from "./modules/auth/auth.middleware";
import { authRoutes } from "./modules/auth/auth.routes";
import { AuthService } from "./modules/auth/auth.service";
// The version reported by /config: the API package's, inlined at build time.
import packageJson from "../package.json" with { type: "json" };

/** Dependencies of the application, injected so tests can use an in-memory database. */
export interface AppDeps {
  db: Db;
  config: Config;
  /** Enables request logging (default `true`). */
  logRequests?: boolean;
  /** Sends emails. Required when `config.mail` is set. */
  mailer?: Mailer | null;
  /** Measures the requests. Left out: no metrics. */
  metrics?: Metrics | null;
}

/**
 * Turns every error into a JSON response `{ statusCode, error, message }`:
 * - {@link HttpError}: its status and code (and `details`, if any);
 * - errors of `express.json()` (malformed JSON, body too large…): their status, with the body-parser error type as code;
 * - anything else: logged, and answered with a 500 that reveals nothing.
 */
const errorHandler: ErrorRequestHandler = (err: unknown, req, res, _next) => {
  let statusCode = 500;
  let message = "internal_error";
  let details: unknown;

  if (err instanceof HttpError) {
    ({ statusCode, message, details } = err);
  } else if (isClientError(err)) {
    statusCode = err.status;
    message = err.type ?? "bad_request";
  } else {
    logger.error({ err, method: req.method, url: req.originalUrl }, "Unhandled error");
  }

  res.status(statusCode).json({ statusCode, error: STATUS_CODES[statusCode], message, ...(details === undefined ? {} : { details }) });
};

/** Errors raised by Express middlewares (body-parser…) for a bad request: 4xx `status`, and `expose` set. */
const isClientError = (err: unknown): err is { status: number; type?: string } =>
  typeof err === "object" &&
  err !== null &&
  "expose" in err &&
  err.expose === true &&
  "status" in err &&
  typeof err.status === "number" &&
  err.status >= 400 &&
  err.status < 500;

/**
 * Builds the Express application with all its routes, without starting it.
 *
 * Routes: `GET /health`, `GET /config` (version, whether new accounts verify their email, and the contact address), and the `/auth` and `/applications` modules. Routes that need a logged-in user use
 * `requireAuth` (`modules/auth/auth.middleware.ts`).
 */
export function buildApp({ db, config, logRequests = true, mailer = null, metrics = null }: AppDeps) {
  if (config.mail && !mailer) throw new Error("config.mail is set: a mailer is required");
  const app = express();
  app.disable("x-powered-by");
  // Client IP behind reverse proxies (for rate limits): trust exactly `trustProxy` hops of X-Forwarded-For.
  app.set("trust proxy", config.trustProxy);
  if (metrics) app.use(metrics.measure);
  // Before parsing bodies: refused requests cost as little as possible.
  app.use(perIpLimit(config.rateLimit.apiPerMinute));
  if (logRequests) app.use(pinoHttp({ logger }));
  // Room for the largest application: 64 KiB of content, base64-encoded (~87 KB).
  app.use(express.json({ limit: "128kb" }));
  app.use(cookieParser());

  app.get("/health", (_req, res) => {
    res.status(204).end();
  });
  app.get("/config", (_req, res) => {
    res.json({ version: packageJson.version, emailVerification: config.mail !== null, contactEmail: config.contactEmail });
  });

  const { mailsPerAddressPerHour, mailsPerHour } = config.rateLimit;
  const limitedMailer = mailer && limitMailer(mailer, mailsPerAddressPerHour, mailsPerHour);
  const authService = new AuthService(db, config, limitedMailer);
  app.use(
    "/auth",
    mountedOn("/auth"),
    authRoutes({
      service: authService,
      secureCookies: config.secureCookies,
      limit: perIpLimit(config.rateLimit.authPerMinute),
    }),
  );
  app.use(
    "/applications",
    mountedOn("/applications"),
    applicationsRoutes({ service: new ApplicationsService(db), requireAuth: requireAuth(authService) }),
  );

  app.use((_req, _res, next) => {
    next(new HttpError(404, "not_found"));
  });
  app.use(errorHandler);

  return app;
}
