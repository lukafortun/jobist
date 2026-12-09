/**
 * Server configuration, read from environment variables (and from `.env` in development).
 *
 * @module
 */
import "dotenv/config";

/** Server configuration. See `.env.example` for the matching environment variables. */
export interface Config {
  /** PostgreSQL connection URL (`DATABASE_URL`). */
  databaseUrl: string;
  /** Interface the HTTP server listens on (`HOST`, default `localhost`; `0.0.0.0` in a container). */
  host: string;
  /** HTTP port (`PORT`, default 3000). */
  port: number;
  /** If `false`, only the very first account (the future admin) can register (`REGISTRATION_OPEN`). */
  registrationOpen: boolean;
  /** HMAC key that derives the fake salt returned by `/auth/prelogin` for unknown emails (`PRELOGIN_SECRET`). */
  preloginSecret: string;
  /** Session lifetime, in seconds (`SESSION_TTL_SECONDS`, default 30 days). */
  sessionTtlSeconds: number;
  /** Recovery token lifetime, in seconds (`RECOVERY_TOKEN_TTL_SECONDS`, default 15 minutes). */
  recoveryTokenTtlSeconds: number;
  /** Sets the `Secure` flag on cookies; enabled when `NODE_ENV` is `production`. */
  secureCookies: boolean;
}

const required = (name: string): string => {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable: ${name}`);
  return value;
};

/**
 * Reads and validates the configuration.
 *
 * @throws Error if a required variable is missing, or if `PRELOGIN_SECRET` is shorter than 32 characters.
 */
export const loadConfig = (): Config => {
  const preloginSecret = required("PRELOGIN_SECRET");
  if (preloginSecret.length < 32) throw new Error("PRELOGIN_SECRET must be at least 32 characters long");

  return {
    databaseUrl: required("DATABASE_URL"),
    host: process.env.HOST ?? "localhost",
    port: Number(process.env.PORT ?? 3000),
    registrationOpen: process.env.REGISTRATION_OPEN !== "false",
    preloginSecret,
    sessionTtlSeconds: Number(process.env.SESSION_TTL_SECONDS ?? 60 * 60 * 24 * 30),
    recoveryTokenTtlSeconds: Number(process.env.RECOVERY_TOKEN_TTL_SECONDS ?? 60 * 15),
    secureCookies: process.env.NODE_ENV === "production",
  };
};
