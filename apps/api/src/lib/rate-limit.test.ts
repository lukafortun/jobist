import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import type { Config } from "../config/env";
import type { Db } from "../db/client";
import { buildApp } from "../server";
import { testConfig } from "../test-config";
import type { Mail } from "./mailer";
import { limitMailer, WindowLimiter } from "./rate-limit";

describe("WindowLimiter", () => {
  it("allows `max` events per window, then refuses until they get old enough", () => {
    let now = 0;
    const limiter = new WindowLimiter(2, 1000, () => now);

    expect(limiter.tryTake("a")).toBe(true);
    expect(limiter.tryTake("a")).toBe(true);
    expect(limiter.tryTake("a")).toBe(false);
    expect(limiter.tryTake("b")).toBe(true);

    now = 999;
    expect(limiter.tryTake("a")).toBe(false);
    now = 1000;
    expect(limiter.tryTake("a")).toBe(true);
  });

  it("does not limit with max = 0", () => {
    const limiter = new WindowLimiter(0, 1000);
    for (let i = 0; i < 100; i++) expect(limiter.tryTake("a")).toBe(true);
  });
});

describe("limitMailer", () => {
  const setup = (perAddress: number, total: number) => {
    let now = 0;
    const sent: Mail[] = [];
    const mailer = limitMailer(
      { send: (mail) => Promise.resolve(void sent.push(mail)), verify: vi.fn(() => Promise.resolve()) },
      perAddress,
      total,
      () => now,
    );
    const mail = (to: string) => mailer.send({ to, subject: "s", text: "t", html: "h" });
    return { sent, mail, mailer, advance: (ms: number) => (now += ms) };
  };

  it("drops emails over the per-address limit, without failing", async () => {
    const { sent, mail, advance } = setup(2, 0);
    await mail("a@example.com");
    await mail("A@Example.com ");
    await expect(mail("a@example.com")).resolves.toBeUndefined();
    await mail("b@example.com");
    expect(sent.map((m) => m.to)).toEqual(["a@example.com", "A@Example.com ", "b@example.com"]);

    advance(60 * 60 * 1000);
    await mail("a@example.com");
    expect(sent).toHaveLength(4);
  });

  it("drops emails over the global limit", async () => {
    const { sent, mail } = setup(0, 2);
    await mail("a@example.com");
    await mail("b@example.com");
    await mail("c@example.com");
    expect(sent).toHaveLength(2);
  });
});

describe("HTTP rate limits", () => {
  // The limits run before validation and before any database access: invalid requests are enough.
  const db = {} as Db;
  const app = (rateLimit: Partial<Config["rateLimit"]>, trustProxy = 0) =>
    buildApp({ db, config: { ...testConfig, trustProxy, rateLimit: { ...testConfig.rateLimit, ...rateLimit } }, logRequests: false });

  it("limits the /auth routes that do work, per IP, with a JSON 429", async () => {
    const server = app({ authPerMinute: 2 });
    await request(server).post("/auth/prelogin").send({}).expect(400);
    await request(server).post("/auth/login").send({}).expect(400);

    const res = await request(server).post("/auth/register").send({}).expect(429);
    expect(res.body).toEqual({ statusCode: 429, error: "Too Many Requests", message: "too_many_requests" });
    expect(res.headers["retry-after"]).toBeDefined();

    // Session routes are not concerned.
    await request(server).get("/auth/me").expect(401);
    await request(server).post("/auth/logout").expect(204);
  });

  it("limits the whole API per IP, except the health check", async () => {
    const server = app({ apiPerMinute: 2 });
    await request(server).get("/config").expect(200);
    await request(server).get("/config").expect(200);
    await request(server).get("/config").expect(429);
    await request(server).get("/applications").expect(429);
    await request(server).get("/health").expect(204);
  });

  it("counts each client separately behind a trusted proxy", async () => {
    const server = app({ apiPerMinute: 1 }, 1);
    await request(server).get("/config").set("X-Forwarded-For", "203.0.113.1").expect(200);
    await request(server).get("/config").set("X-Forwarded-For", "203.0.113.1").expect(429);
    await request(server).get("/config").set("X-Forwarded-For", "203.0.113.2").expect(200);
  });

  it("ignores X-Forwarded-For without a trusted proxy, so clients cannot fake their IP", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined); // express-rate-limit warns about the header.
    const server = app({ apiPerMinute: 1 });
    await request(server).get("/config").set("X-Forwarded-For", "203.0.113.1").expect(200);
    await request(server).get("/config").set("X-Forwarded-For", "203.0.113.2").expect(429);
    vi.restoreAllMocks();
  });
});
