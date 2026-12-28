/**
 * Entry point: loads the configuration, connects to the database, and starts the HTTP server.
 *
 * @module
 */
import { buildApp } from "./server";
import { logger } from "./logger";
import { loadConfig } from "./config/env";
import { createDb } from "./db/client";
import { createSmtpMailer } from "./lib/mailer";
import { createMetrics, createMetricsServer } from "./lib/metrics";

const config = loadConfig();

logger.info("Starting server...");
logger.info(config.mail ? `Email verification on, links to ${config.mail.publicUrl}` : "Email verification off (no SMTP_URL)");
const mailer = config.mail ? createSmtpMailer(config.mail) : null;
// Checked at startup, so a wrong SMTP_URL shows up now rather than at the first sign-up. Not fatal: the server
// may be temporarily unreachable.
mailer?.verify().then(
  () => {
    logger.info("SMTP connection OK");
  },
  (err: unknown) => {
    logger.error({ err }, "SMTP connection failed: check SMTP_URL (user, password, host, port)");
  },
);
const metrics = config.metricsPort === null ? null : createMetrics();
const app = buildApp({ db: createDb(config.databaseUrl), config, mailer, metrics });

const server = app.listen(config.port, config.host, (error) => {
  if (error) {
    logger.fatal({ err: error }, "Could not start server");
    process.exit(1);
  }
  logger.info(`Server listening on http://${config.host}:${String(config.port)}`);
});

if (metrics && config.metricsPort !== null) {
  const metricsPort = config.metricsPort;
  createMetricsServer(metrics.registry)
    // Not fatal: the API works without its metrics.
    .on("error", (err) => {
      logger.error({ err }, "Could not start the metrics server");
    })
    .listen(metricsPort, config.host, () => {
      logger.info(`Metrics on http://${config.host}:${String(metricsPort)}/metrics`);
    });
}

// `docker stop` sends SIGTERM: finish in-flight requests, then exit.
for (const signal of ["SIGTERM", "SIGINT"] as const) {
  process.once(signal, () => {
    logger.info(`${signal} received, shutting down`);
    server.close(() => process.exit(0));
  });
}
