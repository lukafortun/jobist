import { randomBytes, randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import type { Application } from "@jobist/shared";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { Config } from "../../config/env";
import type { Db } from "../../db/client";
import { buildApp } from "../../server";

const config: Config = {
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
const server = buildApp({ db, config, logRequests: false });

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

const b64 = (n: number) => randomBytes(n).toString("base64");

/** Registers and logs in a new account; returns its `Cookie` header value. */
const newUser = async () => {
  const account = {
    userId: randomUUID(),
    email: `${randomUUID()}@example.com`,
    authKey: b64(32),
    recoveryAuthKey: b64(32),
    wraps: {
      password: { wrappedKey: b64(48), iv: b64(12), kdfSalt: b64(16), kdfParams: { alg: "argon2id", m: 65536, t: 3, p: 1 } },
      recovery: { wrappedKey: b64(48), iv: b64(12) },
    },
  };
  await request(server).post("/auth/register").send(account).expect(201);
  const login = await request(server).post("/auth/login").send({ email: account.email, authKey: account.authKey });
  const setCookie = [login.headers["set-cookie"] ?? []].flat()[0] ?? "";
  return setCookie.split(";")[0] ?? "";
};

const encrypted = (urlIndex: string | null = b64(32)) => ({ keyVersion: 1, ciphertext: b64(200), iv: b64(12), urlIndex });

/** Request helpers bound to a session cookie. */
const as = (cookie: string) => ({
  list: (query = "") => request(server).get(`/applications${query}`).set("Cookie", cookie),
  create: (body: object) => request(server).post("/applications").set("Cookie", cookie).send(body),
  update: (id: string, body: object) => request(server).put(`/applications/${id}`).set("Cookie", cookie).send(body),
  remove: (id: string) => request(server).delete(`/applications/${id}`).set("Cookie", cookie),
});

const createOne = async (cookie: string, urlIndex?: string | null) => {
  const res = await as(cookie).create({ id: randomUUID(), ...encrypted(urlIndex) }).expect(201);
  return res.body as Application;
};

describe("authentication", () => {
  it("requires a session on every route", async () => {
    const id = randomUUID();
    await request(server).get("/applications").expect(401);
    await request(server).post("/applications").send({ id, ...encrypted() }).expect(401);
    await request(server).put(`/applications/${id}`).send({ revision: 1, ...encrypted() }).expect(401);
    await request(server).delete(`/applications/${id}`).expect(401);
  });
});

describe("POST /applications", () => {
  it("stores the encrypted envelope as sent, at revision 1", async () => {
    const cookie = await newUser();
    const body = { id: randomUUID(), ...encrypted() };

    const res = await as(cookie).create(body).expect(201);

    const created = res.body as Application;
    expect(created).toMatchObject({ ...body, revision: 1 });
    expect(created.createdAt).toBe(created.updatedAt);
    expect((await as(cookie).list()).body).toEqual([res.body]);
  });

  it("allows duplicate URLs, and finds them by urlIndex", async () => {
    const cookie = await newUser();
    const urlIndex = b64(32);
    const a = await createOne(cookie, urlIndex);
    const b = await createOne(cookie, urlIndex);
    await createOne(cookie);
    await createOne(cookie, null);

    const res = await as(cookie).list(`?urlIndex=${encodeURIComponent(urlIndex)}`).expect(200);
    expect((res.body as Application[]).map((app) => app.id).sort()).toEqual([a.id, b.id].sort());
  });

  it("rejects an ID already taken", async () => {
    const cookie = await newUser();
    const app = await createOne(cookie);
    const res = await as(cookie).create({ id: app.id, ...encrypted() }).expect(409);
    expect(res.body).toMatchObject({ message: "application_exists" });
  });

  it("rejects content encrypted with another DEK version", async () => {
    const cookie = await newUser();
    const res = await as(cookie).create({ id: randomUUID(), ...encrypted(), keyVersion: 2 }).expect(400);
    expect(res.body).toMatchObject({ message: "stale_key_version" });
  });

  it("validates the envelope", async () => {
    const cookie = await newUser();
    await as(cookie).create({ id: randomUUID(), ...encrypted(), iv: b64(16) }).expect(400);
    await as(cookie).create({ id: "not-a-uuid", ...encrypted() }).expect(400);
    await as(cookie).list("?urlIndex=short").expect(400);
  });
});

describe("GET /applications", () => {
  it("lists the user's applications, most recently updated first", async () => {
    const cookie = await newUser();
    const first = await createOne(cookie);
    const second = await createOne(cookie);
    await as(cookie).update(first.id, { revision: 1, ...encrypted() }).expect(200);

    const ids = ((await as(cookie).list()).body as Application[]).map((app) => app.id);
    expect(ids).toEqual([first.id, second.id]);
  });
});

describe("PUT /applications/:id", () => {
  it("replaces the content and increments the revision", async () => {
    const cookie = await newUser();
    const app = await createOne(cookie);
    const next = encrypted(null);

    const res = await as(cookie).update(app.id, { revision: 1, ...next }).expect(200);

    const updated = res.body as Application;
    expect(updated).toMatchObject({ id: app.id, ...next, revision: 2, createdAt: app.createdAt });
    expect(Date.parse(updated.updatedAt)).toBeGreaterThanOrEqual(Date.parse(app.updatedAt));
  });

  it("refuses a stale revision, and returns the current version", async () => {
    const cookie = await newUser();
    const app = await createOne(cookie);
    const winner = await as(cookie).update(app.id, { revision: 1, ...encrypted() }).expect(200);

    const res = await as(cookie).update(app.id, { revision: 1, ...encrypted() }).expect(409);

    expect(res.body).toMatchObject({ message: "revision_conflict", details: { current: winner.body as Application } });
  });

  it("answers 404 for an unknown or malformed ID", async () => {
    const cookie = await newUser();
    await as(cookie).update(randomUUID(), { revision: 1, ...encrypted() }).expect(404);
    await as(cookie).update("not-a-uuid", { revision: 1, ...encrypted() }).expect(404);
  });
});

describe("DELETE /applications/:id", () => {
  it("deletes permanently", async () => {
    const cookie = await newUser();
    const app = await createOne(cookie);
    const other = await createOne(cookie);

    await as(cookie).remove(app.id).expect(204);

    expect(((await as(cookie).list()).body as Application[]).map((a) => a.id)).toEqual([other.id]);
    await as(cookie).remove(app.id).expect(404);
    await as(cookie).update(app.id, { revision: 1, ...encrypted() }).expect(404);
  });
});

describe("isolation between users", () => {
  it("hides other users' applications: not listed, and 404 on update or delete", async () => {
    const alice = await newUser();
    const bob = await newUser();
    const app = await createOne(alice);

    expect((await as(bob).list()).body).toEqual([]);
    await as(bob).update(app.id, { revision: 1, ...encrypted() }).expect(404);
    await as(bob).remove(app.id).expect(404);
    await as(bob).create({ id: app.id, ...encrypted() }).expect(409);

    expect((await as(alice).list()).body).toEqual([app]);
  });
});
