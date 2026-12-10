import { randomBytes, randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { Db } from "../../db/client";
import { deviceTokens } from "../../db/schema";
import { hashToken } from "../../lib/crypto";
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

const server = () => buildApp({ db, config: testConfig, logRequests: false });

const b64 = (n: number) => randomBytes(n).toString("base64");
const kdfParams = { alg: "argon2id", m: 65536, t: 3, p: 1 } as const;
const newWraps = () => ({
  password: { wrappedKey: b64(48), iv: b64(12), kdfSalt: b64(16), kdfParams },
  recovery: { wrappedKey: b64(48), iv: b64(12) },
});

const register = async (app: ReturnType<typeof server>) => {
  const account = {
    userId: randomUUID(),
    email: `${randomUUID()}@example.com`,
    authKey: b64(32),
    recoveryAuthKey: b64(32),
    wraps: newWraps(),
  };
  expect((await request(app).post("/auth/register").send(account)).status).toBe(201);
  return account;
};

const deviceLogin = async (app: ReturnType<typeof server>, account: { email: string; authKey: string }) => {
  const res = await request(app)
    .post("/auth/device-login")
    .send({ email: account.email, authKey: account.authKey, deviceName: "Jobist for Firefox" });
  return res;
};

const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

describe("device tokens", () => {
  it("are issued by a device login, with the password wrap, and only their hash is stored", async () => {
    const app = server();
    const account = await register(app);
    const res = await deviceLogin(app, account);

    expect(res.status).toBe(201);
    expect(res.headers["set-cookie"]).toBeUndefined();
    const body = res.body as { deviceId: string; deviceToken: string; dekVersion: number; wrap: unknown };
    expect(body).toMatchObject({ userId: account.userId, dekVersion: 1, wrap: account.wraps.password });

    const [row] = await db.select().from(deviceTokens).where(eq(deviceTokens.id, body.deviceId));
    expect(row?.name).toBe("Jobist for Firefox");
    expect(row?.token_hash).toEqual(hashToken(Buffer.from(body.deviceToken, "base64url")));
    expect(row?.revoked_at).toBeNull();
  });

  it("are refused with a wrong key, like a login", async () => {
    const app = server();
    const account = await register(app);
    const res = await deviceLogin(app, { email: account.email, authKey: b64(32) });
    expect(res.status).toBe(401);
    expect((res.body as { message: string }).message).toBe("invalid_credentials");
  });

  it("authenticate API requests as Authorization: Bearer", async () => {
    const app = server();
    const account = await register(app);
    const { deviceToken } = (await deviceLogin(app, account)).body as { deviceToken: string };

    const me = await request(app).get("/auth/me").set(bearer(deviceToken));
    expect(me.status).toBe(200);
    expect(me.body).toMatchObject({ userId: account.userId, email: account.email, wrap: account.wraps.password });

    const list = await request(app).get("/applications").set(bearer(deviceToken));
    expect(list.status).toBe(200);
    expect(list.body).toEqual([]);

    expect((await request(app).get("/auth/me").set(bearer(b64(32)))).status).toBe(401);
    expect((await request(app).get("/auth/me").set(bearer("not-a-token"))).status).toBe(401);
  });

  it("are revoked by logging out from the device", async () => {
    const app = server();
    const account = await register(app);
    const { deviceToken, deviceId } = (await deviceLogin(app, account)).body as { deviceToken: string; deviceId: string };

    expect((await request(app).post("/auth/logout").set(bearer(deviceToken))).status).toBe(204);
    expect((await request(app).get("/auth/me").set(bearer(deviceToken))).status).toBe(401);
    const [row] = await db.select().from(deviceTokens).where(eq(deviceTokens.id, deviceId));
    expect(row?.revoked_at).not.toBeNull();
  });

  it("are all revoked by an account recovery", async () => {
    const app = server();
    const account = await register(app);
    const { deviceToken } = (await deviceLogin(app, account)).body as { deviceToken: string };

    const { recoveryToken } = (
      await request(app).post("/auth/recovery").send({ email: account.email, recoveryAuthKey: account.recoveryAuthKey })
    ).body as { recoveryToken: string };
    const completion = { recoveryToken, authKey: b64(32), recoveryAuthKey: b64(32), wraps: newWraps() };
    expect((await request(app).post("/auth/recovery/complete").send(completion)).status).toBe(204);

    expect((await request(app).get("/auth/me").set(bearer(deviceToken))).status).toBe(401);
  });

  it("judge a request on the token alone, even with a valid session cookie", async () => {
    const app = server();
    const account = await register(app);
    const login = await request(app).post("/auth/login").send({ email: account.email, authKey: account.authKey });
    const cookie = [login.headers["set-cookie"] ?? []].flat().join("; ");

    const res = await request(app).get("/auth/me").set("Cookie", cookie).set(bearer(b64(32)));
    expect(res.status).toBe(401);
  });
});
