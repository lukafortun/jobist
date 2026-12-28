/**
 * Prometheus metrics: HTTP requests, and the Node.js process (memory, CPU, event loop…).
 *
 * They are served by their own HTTP server, on a port that no proxy forwards to: the main port is public, since nginx
 * sends it everything under `/api/`.
 *
 * @module
 */
import { createServer, type Server } from "node:http";
import type { RequestHandler } from "express";
import { collectDefaultMetrics, Histogram, Registry } from "prom-client";
import { logger } from "../logger";

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace -- Augments Express's own declarations.
  namespace Express {
    interface Locals {
      /** Path the current router is mounted on, set by {@link mountedOn}. */
      mountPath?: string;
    }
  }
}

/** Metrics of one API process. */
export interface Metrics {
  registry: Registry;
  /** Middleware that measures every request. Must come first, to also count the ones refused early. */
  measure: RequestHandler;
}

/**
 * Remembers where a router is mounted, for the `route` label. Express's `req.baseUrl` cannot be used: it is already
 * reset when the response to an error is sent.
 */
export const mountedOn =
  (path: string): RequestHandler =>
  (_req, res, next) => {
    res.locals.mountPath = path;
    next();
  };

/**
 * Route of a request as declared in the code (`/applications/:id`), never its URL: URLs hold identifiers, and anyone
 * could create endless series by requesting random ones. Requests that reached no route are grouped, per router
 * (`/applications/*`: not logged in, unknown path) or as `unmatched`.
 */
const routeLabel = (mountPath: string | undefined, route: unknown): string => {
  const path =
    typeof route === "object" && route !== null && "path" in route && typeof route.path === "string" ? route.path : undefined;
  if (path === undefined) return mountPath === undefined ? "unmatched" : `${mountPath}/*`;
  return mountPath === undefined ? path : `${mountPath}${path === "/" ? "" : path}`;
};

/** Creates the metrics, in their own registry so that several apps (tests) do not share them. */
export const createMetrics = (): Metrics => {
  const registry = new Registry();
  collectDefaultMetrics({ register: registry });
  // Also counts the requests: a histogram has a `_count` series.
  const duration = new Histogram({
    name: "http_request_duration_seconds",
    help: "Duration of HTTP requests, by method, route and status code",
    labelNames: ["method", "route", "status_code"] as const,
    buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10],
    registers: [registry],
  });

  return {
    registry,
    measure: (req, res, next) => {
      const stop = duration.startTimer();
      res.once("finish", () => {
        const route = routeLabel(res.locals.mountPath, req.route);
        stop({ method: req.method, route, status_code: res.statusCode });
      });
      next();
    },
  };
};

/** Creates the HTTP server of `GET /metrics`, without starting it. */
export const createMetricsServer = (registry: Registry): Server =>
  createServer((req, res) => {
    if (req.method !== "GET" || req.url !== "/metrics") {
      res.writeHead(404).end();
      return;
    }
    registry.metrics().then(
      (body) => {
        res.writeHead(200, { "Content-Type": registry.contentType }).end(body);
      },
      (err: unknown) => {
        logger.error({ err }, "Could not collect the metrics");
        res.writeHead(500).end();
      },
    );
  });
