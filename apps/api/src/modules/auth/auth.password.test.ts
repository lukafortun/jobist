import { randomBytes, randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { Db } from "../../db/client";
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
const newWrap = () => ({
  wrappedKey: b64(48),
  iv: b64(12),
  kdfSalt: b64(16),
  kdfParams: { alg: "argon2id", m: 65536, t: 3, p: 1 },
});

/** An account logged in twice in the web app, and once in the extension. */
const setUp = async () => {
  const app = buildApp({ db, config: testConfig, logRequests: false });
  const account = { userId: randomUUID(), email: `${randomUUID()}@example.com`, authKey: b64(32), recoveryAuthKey: b64(32) };
  const wraps = { password: newWrap(), recovery: { wrappedKey: b64(48), iv: b64(12) } };
  await request(app).post("/auth/register").send({ ...account, wraps }).expect(201);
  const { email, authKey } = account;
  const login = async () => {
    const res = await request(app).post("/auth/login").send({ email, authKey }).expect(200);
    return (res.headers["set-cookie"] as unknown as string[])[0]!.split(";")[0]!;
  };
  const [cookie, otherCookie] = [await login(), await login()];
  const device = await request(app).post("/auth/device-login").send({ email, authKey, deviceName: "Firefox" }).expect(201);
  const { deviceToken } = device.body as { deviceToken: string };
  return { app, account, wraps, cookie, otherCookie, deviceToken };
};

describe("POST /auth/change-password", () => {
  it("replaces the password and its wrap, and leaves the recovery key", async () => {
    const { app, account, wraps, cookie } = await setUp();
    const { email, authKey, recoveryAuthKey } = account;
    const next = { newAuthKey: b64(32), wrap: newWrap() };
    await request(app).post("/auth/change-password").set("Cookie", cookie).send({ authKey, ...next }).expect(204);

    await request(app).post("/auth/login").send({ email, authKey }).expect(401);
    const login = await request(app).post("/auth/login").send({ email, authKey: next.newAuthKey }).expect(200);
    expect(login.body).toMatchObject({ dekVersion: 1, wrap: next.wrap });
    const recovery = await request(app).post("/auth/recovery").send({ email, recoveryAuthKey }).expect(200);
    expect(recovery.body).toMatchObject({ wrap: wraps.recovery });
  });

  it("logs out everything but the session that asked", async () => {
    const { app, account, cookie, otherCookie, deviceToken } = await setUp();
    const { email, authKey, recoveryAuthKey } = account;
    const recovery = await request(app).post("/auth/recovery").send({ email, recoveryAuthKey }).expect(200);
    const { recoveryToken } = recovery.body as { recoveryToken: string };
    await request(app)
      .post("/auth/change-password")
      .set("Cookie", cookie)
      .send({ authKey, newAuthKey: b64(32), wrap: newWrap() })
      .expect(204);

    await request(app).get("/auth/me").set("Cookie", cookie).expect(200);
    await request(app).get("/auth/me").set("Cookie", otherCookie).expect(401);
    await request(app).get("/auth/me").set("Authorization", `Bearer ${deviceToken}`).expect(401);
    const wraps = { password: newWrap(), recovery: { wrappedKey: b64(48), iv: b64(12) } };
    await request(app)
      .post("/auth/recovery/complete")
      .send({ recoveryToken, authKey: b64(32), recoveryAuthKey: b64(32), wraps })
      .expect(401);
  });

  it("does not touch the other accounts", async () => {
    const other = await setUp();
    const { app, account, cookie } = await setUp();
    await request(app)
      .post("/auth/change-password")
      .set("Cookie", cookie)
      .send({ authKey: account.authKey, newAuthKey: b64(32), wrap: newWrap() })
      .expect(204);
    const me = await request(app).get("/auth/me").set("Cookie", other.otherCookie).expect(200);
    expect(me.body).toMatchObject({ wrap: other.wraps.password });
    await request(app).get("/auth/me").set("Authorization", `Bearer ${other.deviceToken}`).expect(200);
  });

  it("needs a session, the current password, and a complete wrap", async () => {
    const { app, account, cookie, otherCookie } = await setUp();
    const body = { authKey: account.authKey, newAuthKey: b64(32), wrap: newWrap() };
    const send = (sent: object) => request(app).post("/auth/change-password").set("Cookie", cookie).send(sent);

    await request(app).post("/auth/change-password").send(body).expect(401);
    const wrong = await send({ ...body, authKey: b64(32) }).expect(401);
    expect(wrong.body).toMatchObject({ message: "invalid_credentials" });
    await send({ ...body, wrap: { wrappedKey: b64(48), iv: b64(12) } }).expect(400);
    await request(app).get("/auth/me").set("Cookie", otherCookie).expect(200);
  });
});
