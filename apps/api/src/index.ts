/**
 * Entry point: loads the configuration, connects to the database, and starts the HTTP server.
 *
 * @module
 */
import { buildApp } from "./server";
import { logger } from "./logger";
import { loadConfig } from "./config/env";
import { createDb } from "./db/client";

const config = loadConfig();

logger.info("Starting server...");
const app = buildApp({ db: createDb(config.databaseUrl), config });

const server = app.listen(config.port, config.host, (error) => {
  if (error) {
    logger.fatal({ err: error }, "Could not start server");
    process.exit(1);
  }
  logger.info(`Server listening on http://${config.host}:${String(config.port)}`);
});

// `docker stop` sends SIGTERM: finish in-flight requests, then exit.
for (const signal of ["SIGTERM", "SIGINT"] as const) {
  process.once(signal, () => {
    logger.info(`${signal} received, shutting down`);
    server.close(() => process.exit(0));
  });
}
