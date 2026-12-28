/**
 * Configuration for tests: in-memory database, no rate limits, no email.
 *
 * @module
 */
import type { Config } from "./config/env";

export const testConfig: Config = {
  databaseUrl: "pglite://memory",
  host: "localhost",
  port: 0,
  metricsPort: null,
  registrationOpen: true,
  preloginSecret: "test-secret-test-secret-test-secret",
  sessionTtlSeconds: 3600,
  recoveryTokenTtlSeconds: 900,
  secureCookies: false,
  trustProxy: 0,
  rateLimit: { authPerMinute: 0, apiPerMinute: 0, mailsPerAddressPerHour: 0, mailsPerHour: 0 },
  mail: null,
  contactEmail: null,
};
