import { randomBytes, randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { Config } from "../../config/env";
import type { Db } from "../../db/client";
import { deviceTokens, recoveryTokens, sessions, users } from "../../db/schema";
import { buildApp } from "../../server";
import { hashToken } from "../../lib/crypto";
import request from "supertest";

const baseConfig: Config = {
  databaseUrl: "pglite://memory",
  host: "localhost",
  port: 0,
  registrationOpen: true,
  preloginSecret: "test-secret-test-secret-test-secret",
  sessionTtlSeconds: 3600,
  recoveryTokenTtlSeconds: 900,
  secureCookies: false,
  mail: null,
};

const client = new PGlite();
const db = drizzle({ client }) as unknown as Db;

beforeAll(async () => {
  await migrate(drizzle({ client }), {
    migrationsFolder: fileURLToPath(new URL("../../../drizzle", import.meta.url)),
  });
});

beforeEach(async () => {
  await db.execute(sql`TRUNCATE users CASCADE`);
});

afterAll(async () => {
  await client.close();
});

const app = (config: Partial<Config> = {}) => buildApp({ db, config: { ...baseConfig, ...config }, logRequests: false });

const b64 = (n: number) => randomBytes(n).toString("base64");
const kdfParams = { alg: "argon2id", m: 65536, t: 3, p: 1 } as const;

const newWraps = () => ({
  password: { wrappedKey: b64(48), iv: b64(12), kdfSalt: b64(16), kdfParams },
  recovery: { wrappedKey: b64(48), iv: b64(12) },
});

const newAccount = (email = `${randomUUID()}@example.com`) => ({
  userId: randomUUID(),
  email,
  authKey: b64(32),
  recoveryAuthKey: b64(32),
  wraps: newWraps(),
});

type Account = ReturnType<typeof newAccount>;

/** Parses the `Set-Cookie` headers of a response. */
const parseCookies = (headers: string[] | string | undefined) =>
  [headers ?? []].flat().map((header) => {
    const [pair = "", ...attributes] = header.split(/;\s*/);
    const [name = "", value = ""] = pair.split("=");
    const attr = new Map(attributes.map((a) => [a.split("=")[0]?.toLowerCase(), a.split("=")[1] ?? true]));
    return { name, value, httpOnly: attr.has("httponly"), sameSite: attr.get("samesite"), path: attr.get("path") };
  });

const post = async (server: ReturnType<typeof app>, url: string, payload: object, cookie?: string) => {
  const req = request(server).post(url);
  if (cookie !== undefined) void req.set("Cookie", cookie);
  const res = await req.send(payload);
  return {
    statusCode: res.status,
    // Typed accessor, so tests can write res.json<{ ... }>().
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters
    json: <T = unknown>() => res.body as T,
    cookies: parseCookies(res.headers["set-cookie"]),
  };
};

const register = async (server: ReturnType<typeof app>, account: Account = newAccount()) => {
  const res = await post(server, "/auth/register", account);
  expect(res.statusCode).toBe(201);
  return account;
};

describe("POST /auth/prelogin", () => {
  it("returns a stable fake salt and default params for an unknown email", async () => {
    const server = app();
    const a = await post(server, "/auth/prelogin", { email: "ghost@example.com" });
    const b = await post(server, "/auth/prelogin", { email: "GHOST@example.com" });
    const other = await post(server, "/auth/prelogin", { email: "other@example.com" });

    expect(a.statusCode).toBe(200);
    expect(Buffer.from(a.json<{ kdfSalt: string }>().kdfSalt, "base64")).toHaveLength(16);
    expect(a.json()).toEqual(b.json());
    expect(a.json<{ kdfSalt: string }>().kdfSalt).not.toBe(other.json<{ kdfSalt: string }>().kdfSalt);
    expect(a.json<{ kdfParams: object }>().kdfParams).toEqual(kdfParams);
  });

  it("returns the salt and params of the password wrap for a known email", async () => {
    const server = app();
    const account = await register(server);
    const res = await post(server, "/auth/prelogin", { email: account.email.toUpperCase() });

    expect(res.json()).toEqual({ kdfSalt: account.wraps.password.kdfSalt, kdfParams });
  });
});

describe("POST /auth/register", () => {
  it("makes the first account admin, and only the first", async () => {
    const server = app();
    const first = await post(server, "/auth/register", newAccount());
    const second = await post(server, "/auth/register", newAccount());

    expect(first.statusCode).toBe(201);
    expect(first.json()).toMatchObject({ isAdmin: true });
    expect(second.json()).toMatchObject({ isAdmin: false });
  });

  it("refuses new accounts when registration is closed, except the very first", async () => {
    const server = app({ registrationOpen: false });
    const first = await post(server, "/auth/register", newAccount());
    const second = await post(server, "/auth/register", newAccount());

    expect(first.statusCode).toBe(201);
    expect(second.statusCode).toBe(403);
    expect(second.json()).toMatchObject({ message: "registration_closed" });
  });

  it("rejects a duplicate email (case-insensitive) or userId", async () => {
    const server = app();
    const account = await register(server);

    const sameEmail = await post(server, "/auth/register", newAccount(account.email.toUpperCase()));
    const sameId = await post(server, "/auth/register", { ...newAccount(), userId: account.userId });

    expect(sameEmail.statusCode).toBe(409);
    expect(sameId.statusCode).toBe(409);
  });

  it("rejects keys and wraps of the wrong size", async () => {
    const server = app();
    const account = newAccount();

    const shortKey = await post(server, "/auth/register", { ...account, authKey: b64(16) });
    const shortWrap = await post(server, "/auth/register", {
      ...account,
      wraps: { ...account.wraps, recovery: { wrappedKey: b64(32), iv: b64(12) } },
    });

    expect(shortKey.statusCode).toBe(400);
    expect(shortWrap.statusCode).toBe(400);
  });

  it("ignores extra fields such as isAdmin", async () => {
    const server = app();
    await register(server);
    const res = await post(server, "/auth/register", { ...newAccount(), isAdmin: true });

    expect(res.statusCode).toBe(201);
    expect(res.json()).toMatchObject({ isAdmin: false });
  });

  it("never stores the auth keys in clear", async () => {
    const server = app();
    const account = await register(server);
    const [row] = await db.select().from(users).where(eq(users.id, account.userId));

    expect(row?.auth_hash).toMatch(/^\$argon2id\$/);
    expect(row?.auth_hash).not.toContain(account.authKey);
    expect(row?.recovery_auth_hash).toMatch(/^\$argon2id\$/);
  });
});

describe("POST /auth/login", () => {
  it("opens a session and returns the password wrap", async () => {
    const server = app();
    const account = await register(server);
    const res = await post(server, "/auth/login", { email: account.email, authKey: account.authKey });

    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ userId: account.userId, dekVersion: 1, wrap: account.wraps.password });

    const cookie = res.cookies.find((c) => c.name === "session");
    expect(cookie).toMatchObject({ httpOnly: true, sameSite: "Strict", path: "/" });

    // Only the token hash is stored in the database.
    const token = Buffer.from(cookie!.value, "base64url");
    const stored = await db.select().from(sessions).where(eq(sessions.token_hash, hashToken(token)));
    expect(stored).toHaveLength(1);
  });

  it("answers the same 401 for a wrong key and an unknown email", async () => {
    const server = app();
    const account = await register(server);

    const wrongKey = await post(server, "/auth/login", { email: account.email, authKey: b64(32) });
    const unknown = await post(server, "/auth/login", { email: "ghost@example.com", authKey: b64(32) });

    expect(wrongKey.statusCode).toBe(401);
    expect(unknown.statusCode).toBe(401);
    expect(wrongKey.json()).toEqual(unknown.json());
    expect(wrongKey.cookies).toHaveLength(0);
  });
});

describe("POST /auth/recovery", () => {
  it("returns a recovery token and the recovery wrap", async () => {
    const server = app();
    const account = await register(server);
    const res = await post(server, "/auth/recovery", { email: account.email, recoveryAuthKey: account.recoveryAuthKey });

    expect(res.statusCode).toBe(200);
    const body = res.json<{ recoveryToken: string; dekVersion: number; wrap: object }>();
    expect(Buffer.from(body.recoveryToken, "base64")).toHaveLength(32);
    expect(body.dekVersion).toBe(1);
    expect(body.wrap).toEqual(account.wraps.recovery);
  });

  it("rejects the password auth key and unknown emails", async () => {
    const server = app();
    const account = await register(server);

    const withAuthKey = await post(server, "/auth/recovery", { email: account.email, recoveryAuthKey: account.authKey });
    const unknown = await post(server, "/auth/recovery", { email: "ghost@example.com", recoveryAuthKey: b64(32) });

    expect(withAuthKey.statusCode).toBe(401);
    expect(unknown.statusCode).toBe(401);
  });

  it("keeps a single active token per account", async () => {
    const server = app();
    const account = await register(server);
    const payload = { email: account.email, recoveryAuthKey: account.recoveryAuthKey };
    await post(server, "/auth/recovery", payload);
    await post(server, "/auth/recovery", payload);

    const tokens = await db.select().from(recoveryTokens).where(eq(recoveryTokens.user_id, account.userId));
    expect(tokens).toHaveLength(1);
  });
});

describe("POST /auth/recovery/complete", () => {
  const startRecovery = async (server: ReturnType<typeof app>, account: Account) => {
    const res = await post(server, "/auth/recovery", { email: account.email, recoveryAuthKey: account.recoveryAuthKey });
    return res.json<{ recoveryToken: string }>().recoveryToken;
  };

  const completion = (recoveryToken: string) => ({
    recoveryToken,
    authKey: b64(32),
    recoveryAuthKey: b64(32),
    wraps: newWraps(),
  });

  it("replaces keys and wraps: only the new credentials work afterwards", async () => {
    const server = app();
    const account = await register(server);
    const next = completion(await startRecovery(server, account));

    const res = await post(server, "/auth/recovery/complete", next);
    expect(res.statusCode).toBe(204);

    const oldLogin = await post(server, "/auth/login", { email: account.email, authKey: account.authKey });
    const newLogin = await post(server, "/auth/login", { email: account.email, authKey: next.authKey });
    expect(oldLogin.statusCode).toBe(401);
    expect(newLogin.json()).toMatchObject({ dekVersion: 1, wrap: next.wraps.password });

    const oldRecovery = await post(server, "/auth/recovery", { email: account.email, recoveryAuthKey: account.recoveryAuthKey });
    const newRecovery = await post(server, "/auth/recovery", { email: account.email, recoveryAuthKey: next.recoveryAuthKey });
    expect(oldRecovery.statusCode).toBe(401);
    expect(newRecovery.json()).toMatchObject({ wrap: next.wraps.recovery });

    const prelogin = await post(server, "/auth/prelogin", { email: account.email });
    expect(prelogin.json()).toMatchObject({ kdfSalt: next.wraps.password.kdfSalt });
  });

  it("revokes every session and device token", async () => {
    const server = app();
    const account = await register(server);
    await post(server, "/auth/login", { email: account.email, authKey: account.authKey });
    await post(server, "/auth/login", { email: account.email, authKey: account.authKey });
    await db.insert(deviceTokens).values({ user_id: account.userId, name: "Firefox", token_hash: randomBytes(32) });

    await post(server, "/auth/recovery/complete", completion(await startRecovery(server, account)));

    const remaining = await db.select().from(sessions).where(eq(sessions.user_id, account.userId));
    const devices = await db.select().from(deviceTokens).where(eq(deviceTokens.user_id, account.userId));
    expect(remaining).toHaveLength(0);
    expect(devices[0]?.revoked_at).toBeInstanceOf(Date);
  });

  it("accepts a token only once", async () => {
    const server = app();
    const account = await register(server);
    const token = await startRecovery(server, account);

    const first = await post(server, "/auth/recovery/complete", completion(token));
    const second = await post(server, "/auth/recovery/complete", completion(token));

    expect(first.statusCode).toBe(204);
    expect(second.statusCode).toBe(401);
  });

  it("rejects an expired or unknown token", async () => {
    const server = app();
    const account = await register(server);
    const token = await startRecovery(server, account);
    await db.update(recoveryTokens).set({ expires_at: new Date(Date.now() - 1000) });

    const expired = await post(server, "/auth/recovery/complete", completion(token));
    const unknown = await post(server, "/auth/recovery/complete", completion(b64(32)));

    expect(expired.statusCode).toBe(401);
    expect(unknown.statusCode).toBe(401);
    const login = await post(server, "/auth/login", { email: account.email, authKey: account.authKey });
    expect(login.statusCode).toBe(200);
  });
});

/** Logs in and returns the `Cookie` header value for the new session. */
const loginCookie = async (server: ReturnType<typeof app>, account: Account) => {
  const res = await post(server, "/auth/login", { email: account.email, authKey: account.authKey });
  const cookie = res.cookies.find((c) => c.name === "session");
  expect(cookie).toBeDefined();
  return `session=${cookie?.value ?? ""}`;
};

const me = async (server: ReturnType<typeof app>, cookie?: string) => {
  const req = request(server).get("/auth/me");
  if (cookie !== undefined) void req.set("Cookie", cookie);
  return req;
};

describe("GET /auth/me (session middleware)", () => {
  it("returns the account of a valid session", async () => {
    const server = app();
    const account = await register(server);
    const res = await me(server, await loginCookie(server, account));

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      userId: account.userId,
      email: account.email,
      isAdmin: true,
      dekVersion: 1,
      wrap: account.wraps.password,
    });
  });

  it.each([
    ["no cookie", undefined],
    ["a malformed token", "session=not-a-token"],
    ["an unknown token", `session=${randomBytes(32).toString("base64url")}`],
  ])("answers 401 unauthenticated with %s", async (_, cookie) => {
    const res = await me(app(), cookie);
    expect(res.status).toBe(401);
    expect(res.body).toMatchObject({ message: "unauthenticated" });
  });

  it("rejects an expired session", async () => {
    const server = app();
    const cookie = await loginCookie(server, await register(server));
    await db.update(sessions).set({ expires_at: new Date(Date.now() - 1000) });

    expect((await me(server, cookie)).status).toBe(401);
  });

  it("rejects sessions revoked by an account recovery", async () => {
    const server = app();
    const account = await register(server);
    const cookie = await loginCookie(server, account);
    const res = await post(server, "/auth/recovery", { email: account.email, recoveryAuthKey: account.recoveryAuthKey });
    await post(server, "/auth/recovery/complete", {
      recoveryToken: res.json<{ recoveryToken: string }>().recoveryToken,
      authKey: b64(32),
      recoveryAuthKey: b64(32),
      wraps: newWraps(),
    });

    expect((await me(server, cookie)).status).toBe(401);
  });

  it("refreshes last_seen_at only when it is stale", async () => {
    const server = app();
    const cookie = await loginCookie(server, await register(server));
    const lastSeen = async () => (await db.select().from(sessions))[0]?.last_seen_at.getTime();

    const recent = new Date(Date.now() - 60 * 1000);
    await db.update(sessions).set({ last_seen_at: recent });
    await me(server, cookie);
    expect(await lastSeen()).toBe(recent.getTime());

    const stale = new Date(Date.now() - 60 * 60 * 1000);
    await db.update(sessions).set({ last_seen_at: stale });
    await me(server, cookie);
    expect(await lastSeen()).toBeGreaterThan(recent.getTime());
  });
});

describe("POST /auth/logout", () => {
  it("deletes only the current session and clears the cookie", async () => {
    const server = app();
    const account = await register(server);
    const cookie = await loginCookie(server, account);
    const otherCookie = await loginCookie(server, account);

    const res = await post(server, "/auth/logout", {}, cookie);
    expect(res.statusCode).toBe(204);
    expect(res.cookies.find((c) => c.name === "session")?.value).toBe("");

    expect((await me(server, cookie)).status).toBe(401);
    expect((await me(server, otherCookie)).status).toBe(200);
  });

  it("succeeds without a session", async () => {
    expect((await post(app(), "/auth/logout", {})).statusCode).toBe(204);
  });
});
