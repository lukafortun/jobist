import request from "supertest";
import { describe, expect, it } from "vitest";
import type { Db } from "../db/client";
import { buildApp } from "../server";
import { testConfig } from "../test-config";
import { createMetrics, createMetricsServer } from "./metrics";

/** None of the requests below reaches the database. */
const start = (config = testConfig) => {
  const metrics = createMetrics();
  return { metrics, app: buildApp({ db: {} as Db, config, logRequests: false, metrics }) };
};

const counted = async (metrics: ReturnType<typeof createMetrics>) => {
  const lines = (await metrics.registry.metrics()).split("\n");
  return lines.filter((line) => line.startsWith("http_request_duration_seconds_count"));
};

describe("HTTP metrics", () => {
  it("labels requests with their route, even when they fail", async () => {
    const { metrics, app } = start();
    await request(app).get("/config");
    await request(app).get("/config?a=1");
    await request(app).get("/auth/me").expect(401);
    await request(app).post("/auth/login").send({}).expect(400);
    expect(await counted(metrics)).toEqual([
      'http_request_duration_seconds_count{method="GET",route="/config",status_code="200"} 2',
      'http_request_duration_seconds_count{method="GET",route="/auth/me",status_code="401"} 1',
      'http_request_duration_seconds_count{method="POST",route="/auth/login",status_code="400"} 1',
    ]);
  });

  it("never uses the URL: requests without a route are grouped", async () => {
    const { metrics, app } = start();
    await request(app).get("/secret-1");
    await request(app).get("/secret-2");
    await request(app).put("/applications/0b9f7a52-5d0b-4f0c-9d56-1f1f0f0f0f0f").expect(401);
    expect(await counted(metrics)).toEqual([
      'http_request_duration_seconds_count{method="GET",route="unmatched",status_code="404"} 2',
      'http_request_duration_seconds_count{method="PUT",route="/applications/*",status_code="401"} 1',
    ]);
  });

  it("counts the requests refused by the rate limit", async () => {
    const { metrics, app } = start({ ...testConfig, rateLimit: { ...testConfig.rateLimit, apiPerMinute: 1 } });
    await request(app).get("/config").expect(200);
    await request(app).get("/config").expect(429);
    expect(await counted(metrics)).toContain(
      'http_request_duration_seconds_count{method="GET",route="unmatched",status_code="429"} 1',
    );
  });
});

describe("GET /metrics", () => {
  it("is not served by the public app", async () => {
    await request(start().app).get("/metrics").expect(404);
  });

  it("is served by the metrics server, with the Node.js metrics", async () => {
    const server = createMetricsServer(start().metrics.registry);
    const res = await request(server).get("/metrics").expect(200);
    expect(res.headers["content-type"]).toContain("text/plain");
    expect(res.text).toContain("nodejs_eventloop_lag_p99_seconds");
    await request(server).get("/").expect(404);
  });
});
