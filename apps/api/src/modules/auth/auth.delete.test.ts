import { randomBytes, randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { Db } from "../../db/client";
import { applications, deviceTokens, keyWraps, sessions, users } from "../../db/schema";
import { buildApp } from "../../server";
import { testConfig } from "../../test-config";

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

const b64 = (n: number) => randomBytes(n).toString("base64");

/** Registers, logs in, connects a device and saves an application. */
const populatedAccount = async (app: ReturnType<typeof buildApp>) => {
  const account = { userId: randomUUID(), email: `${randomUUID()}@example.com`, authKey: b64(32) };
  const kdfParams = { alg: "argon2id", m: 65536, t: 3, p: 1 };
  const wraps = {
    password: { wrappedKey: b64(48), iv: b64(12), kdfSalt: b64(16), kdfParams },
    recovery: { wrappedKey: b64(48), iv: b64(12) },
  };
  await request(app).post("/auth/register").send({ ...account, recoveryAuthKey: b64(32), wraps }).expect(201);
  const { email, authKey } = account;
  const login = await request(app).post("/auth/login").send({ email, authKey }).expect(200);
  const cookie = (login.headers["set-cookie"] as unknown as string[]).map((c) => c.split(";")[0]).join("; ");
  await request(app).post("/auth/device-login").send({ email, authKey, deviceName: "Firefox" }).expect(201);
  await request(app)
    .post("/applications")
    .set("Cookie", cookie)
    .send({ id: randomUUID(), keyVersion: 1, ciphertext: b64(100), iv: b64(12), urlIndex: null })
    .expect(201);
  return { ...account, cookie };
};

const rowCounts = () => Promise.all([users, keyWraps, sessions, deviceTokens, applications].map((table) => db.$count(table)));

describe("POST /auth/delete-account", () => {
  it("deletes the account and all it owns, and nothing of the others", async () => {
    const app = buildApp({ db, config: testConfig, logRequests: false });
    const { cookie, authKey } = await populatedAccount(app);
    const other = await populatedAccount(app);
    expect(await rowCounts()).toEqual([2, 4, 2, 2, 2]);

    const res = await request(app).post("/auth/delete-account").set("Cookie", cookie).send({ authKey });
    expect(res.status).toBe(204);
    expect(res.headers["set-cookie"]?.[0]).toMatch(/^session=;/);
    expect(await rowCounts()).toEqual([1, 2, 1, 1, 1]);
    await request(app).get("/auth/me").set("Cookie", cookie).expect(401);
    await request(app).get("/auth/me").set("Cookie", other.cookie).expect(200);
  });

  it("needs a session and the right password, the account's own", async () => {
    const app = buildApp({ db, config: testConfig, logRequests: false });
    const { cookie, authKey } = await populatedAccount(app);
    const other = await populatedAccount(app);
    await request(app).post("/auth/delete-account").send({ authKey }).expect(401);
    for (const wrong of [b64(32), other.authKey]) {
      const res = await request(app).post("/auth/delete-account").set("Cookie", cookie).send({ authKey: wrong });
      expect([res.status, (res.body as { message: string }).message]).toEqual([401, "invalid_credentials"]);
    }
    await request(app).post("/auth/delete-account").set("Cookie", cookie).send({}).expect(400);
    expect(await db.$count(users)).toBe(2);
  });
});
