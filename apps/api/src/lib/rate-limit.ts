/**
 * Abuse limits: per-IP request limits, and limits on the emails sent.
 *
 * Counters are kept in memory: they reset when the server restarts, and are not shared between several instances
 * of the API (enough for a single instance).
 *
 * @module
 */
import type { RequestHandler } from "express";
import { rateLimit } from "express-rate-limit";
import { logger } from "../logger";
import { HttpError } from "./http-error";
import type { Mailer } from "./mailer";

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;

/**
 * Middleware that allows `perMinute` requests per minute and per client IP, then answers 429 `too_many_requests`
 * (with `RateLimit` and `Retry-After` headers). `0` disables it.
 *
 * Behind a proxy, the client IP is only right if the app's `trust proxy` setting matches it (`TRUST_PROXY`).
 */
export const perIpLimit = (perMinute: number): RequestHandler => {
  if (perMinute === 0) {
    return (_req, _res, next) => {
      next();
    };
  }
  return rateLimit({
    windowMs: MINUTE,
    limit: perMinute,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    skip: (req) => req.path === "/health",
    handler: (_req, _res, next) => {
      next(new HttpError(429, "too_many_requests"));
    },
  });
};

/** Counts events per key over a sliding window, and refuses those over the limit. */
export class WindowLimiter {
  private readonly hits = new Map<string, number[]>();

  /** @param max - Events allowed per window and per key; `0` means no limit. */
  constructor(
    private readonly max: number,
    private readonly windowMs: number,
    private readonly now: () => number = Date.now,
  ) {}

  /** Records an event for `key` and returns `true`, or returns `false` (and records nothing) if over the limit. */
  tryTake(key: string): boolean {
    if (this.max === 0) return true;
    const now = this.now();
    if (this.hits.size > 10_000) this.prune(now);
    const recent = (this.hits.get(key) ?? []).filter((time) => now - time < this.windowMs);
    if (recent.length >= this.max) {
      this.hits.set(key, recent);
      return false;
    }
    recent.push(now);
    this.hits.set(key, recent);
    return true;
  }

  /** Forgets the keys that have no event left in the window, so memory does not grow forever. */
  private prune(now: number) {
    for (const [key, times] of this.hits) {
      if (times.every((time) => now - time >= this.windowMs)) this.hits.delete(key);
    }
  }
}

/**
 * Wraps a mailer so that it sends at most `perAddressPerHour` emails per hour to a same address, and `perHour` in
 * total. Emails over a limit are dropped (and logged) without any error: the caller's response must not change,
 * or it would reveal whether an email was sent.
 */
export const limitMailer = (mailer: Mailer, perAddressPerHour: number, perHour: number, now = Date.now): Mailer => {
  const perAddress = new WindowLimiter(perAddressPerHour, HOUR, now);
  const total = new WindowLimiter(perHour, HOUR, now);
  return {
    async send(mail) {
      if (!perAddress.tryTake(mail.to.trim().toLowerCase())) {
        logger.warn({ subject: mail.subject }, "Email not sent: too many emails to this address in the last hour");
        return;
      }
      if (!total.tryTake("all")) {
        logger.warn({ subject: mail.subject }, "Email not sent: hourly email limit reached (MAILS_PER_HOUR)");
        return;
      }
      await mailer.send(mail);
    },
    verify: () => mailer.verify(),
  };
};
