/**
 * Server configuration, read from environment variables (and from `.env` in development).
 *
 * @module
 */
import "dotenv/config";

/** Email sending, for the verification of new accounts. */
export interface MailConfig {
  /** SMTP connection URL (`SMTP_URL`), e.g. `smtps://user:password@smtp.example.com:465`. */
  smtpUrl: string;
  /** Sender address (`MAIL_FROM`), e.g. `Jobist <no-reply@example.com>`. */
  from: string;
  /** Public URL of the web app (`PUBLIC_URL`), used in the links sent by email. No trailing slash. */
  publicUrl: string;
  /** Lifetime of a verification link, in seconds (`EMAIL_VERIFICATION_TTL_SECONDS`, default 24 hours). */
  verificationTtlSeconds: number;
}

/** Abuse limits. Each one is disabled by `0`. */
export interface RateLimitConfig {
  /** Requests per minute and per IP on the `/auth` routes that do work (`AUTH_RATE_LIMIT_PER_MINUTE`, default 20). */
  authPerMinute: number;
  /** Requests per minute and per IP on the whole API (`API_RATE_LIMIT_PER_MINUTE`, default 300). */
  apiPerMinute: number;
  /** Emails per hour to a same address (`MAILS_PER_ADDRESS_PER_HOUR`, default 3). */
  mailsPerAddressPerHour: number;
  /** Emails per hour in total, to stay within the SMTP provider's quota (`MAILS_PER_HOUR`, default 100). */
  mailsPerHour: number;
}

/** Server configuration. See `.env.example` for the matching environment variables. */
export interface Config {
  /** PostgreSQL connection URL (`DATABASE_URL`). */
  databaseUrl: string;
  /** Interface the HTTP server listens on (`HOST`, default `localhost`; `0.0.0.0` in a container). */
  host: string;
  /** HTTP port (`PORT`, default 3000). */
  port: number;
  /**
   * Port of the Prometheus metrics, `GET /metrics` (`METRICS_PORT`). `null` when unset or 0: no metrics. Never make it
   * public: it is a separate port so that the proxies in front of the API do not serve it.
   */
  metricsPort: number | null;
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
  /**
   * Number of reverse proxies in front of the API (`TRUST_PROXY`, default 0), so that the client IP used by rate
   * limits is read from `X-Forwarded-For`. Must match reality: too high, and clients can fake their IP.
   */
  trustProxy: number;
  rateLimit: RateLimitConfig;
  /**
   * Email sending. When set, new accounts must verify their email address, and registration no longer reveals
   * whether an account exists. When `null` (no `SMTP_URL`), accounts are created immediately.
   */
  mail: MailConfig | null;
  /**
   * Who to write to about this server, shown in the privacy policy (`CONTACT_EMAIL`): requests to access or erase
   * data, among others. `null` when unset.
   */
  contactEmail: string | null;
}

/** Reads a non-negative integer variable, or returns `fallback` if unset. */
const integer = (name: string, fallback: number): number => {
  const raw = process.env[name];
  if (raw === undefined || raw === "") return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 0) throw new Error(`${name} must be a non-negative integer`);
  return value;
};

const required = (name: string): string => {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable: ${name}`);
  return value;
};

/** Reads the email configuration: `null` without `SMTP_URL`, otherwise `MAIL_FROM` and `PUBLIC_URL` are required. */
const loadMailConfig = (): MailConfig | null => {
  const smtpUrl = process.env.SMTP_URL;
  if (!smtpUrl) return null;
  const publicUrl = required("PUBLIC_URL");
  if (!/^https?:\/\//.test(publicUrl)) throw new Error("PUBLIC_URL must start with http:// or https://");
  return {
    smtpUrl,
    from: required("MAIL_FROM"),
    publicUrl: publicUrl.replace(/\/+$/, ""),
    verificationTtlSeconds: Number(process.env.EMAIL_VERIFICATION_TTL_SECONDS ?? 60 * 60 * 24),
  };
};

/**
 * Reads and validates the configuration.
 *
 * @throws Error if a required variable is missing, if `PRELOGIN_SECRET` is shorter than 32 characters, or if
 *   `SMTP_URL` is set without `MAIL_FROM` and `PUBLIC_URL`.
 */
const loadContactEmail = (): string | null => {
  const email = process.env.CONTACT_EMAIL?.trim();
  if (!email) return null;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("CONTACT_EMAIL must be an email address");
  return email;
};

export const loadConfig = (): Config => {
  const preloginSecret = required("PRELOGIN_SECRET");
  if (preloginSecret.length < 32) throw new Error("PRELOGIN_SECRET must be at least 32 characters long");

  return {
    databaseUrl: required("DATABASE_URL"),
    host: process.env.HOST ?? "localhost",
    port: Number(process.env.PORT ?? 3000),
    metricsPort: integer("METRICS_PORT", 0) || null,
    registrationOpen: process.env.REGISTRATION_OPEN !== "false",
    preloginSecret,
    sessionTtlSeconds: Number(process.env.SESSION_TTL_SECONDS ?? 60 * 60 * 24 * 30),
    recoveryTokenTtlSeconds: Number(process.env.RECOVERY_TOKEN_TTL_SECONDS ?? 60 * 15),
    secureCookies: process.env.NODE_ENV === "production",
    trustProxy: integer("TRUST_PROXY", 0),
    rateLimit: {
      authPerMinute: integer("AUTH_RATE_LIMIT_PER_MINUTE", 20),
      apiPerMinute: integer("API_RATE_LIMIT_PER_MINUTE", 300),
      mailsPerAddressPerHour: integer("MAILS_PER_ADDRESS_PER_HOUR", 3),
      mailsPerHour: integer("MAILS_PER_HOUR", 100),
    },
    mail: loadMailConfig(),
    contactEmail: loadContactEmail(),
  };
};
