import { randomBytes, randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { Config } from "../../config/env";
import { testConfig } from "../../test-config";
import type { Db } from "../../db/client";
import { pendingRegistrations, users } from "../../db/schema";
import type { Mail } from "../../lib/mailer";
import { buildApp } from "../../server";

// Registration with email verification on (`config.mail` set).

const config: Config = {
  ...testConfig,
  mail: { smtpUrl: "smtp://unused", from: "Jobist <no-reply@example.com>", publicUrl: "https://jobist.example", verificationTtlSeconds: 3600 },
};

const client = new PGlite();
const db = drizzle({ client }) as unknown as Db;
let mails: Mail[] = [];
const mailer = { send: vi.fn((mail: Mail) => Promise.resolve(void mails.push(mail))), verify: () => Promise.resolve() };

beforeAll(async () => {
  await migrate(drizzle({ client }), {
    migrationsFolder: fileURLToPath(new URL("../../../drizzle", import.meta.url)),
  });
});

beforeEach(async () => {
  await db.execute(sql`TRUNCATE users, pending_registrations CASCADE`);
  mails = [];
});

afterAll(async () => {
  await client.close();
});

const app = (overrides: Partial<Config> = {}) =>
  buildApp({ db, config: { ...config, ...overrides }, logRequests: false, mailer });

const b64 = (n: number) => randomBytes(n).toString("base64");
const newAccount = (email = `${randomUUID()}@example.com`) => ({
  userId: randomUUID(),
  email,
  authKey: b64(32),
  recoveryAuthKey: b64(32),
  wraps: {
    password: { wrappedKey: b64(48), iv: b64(12), kdfSalt: b64(16), kdfParams: { alg: "argon2id", m: 65536, t: 3, p: 1 } },
    recovery: { wrappedKey: b64(48), iv: b64(12) },
  },
});

/** Emails are sent in the background: waits for the expected number. */
const waitForMails = (n: number) => vi.waitFor(() => { expect(mails).toHaveLength(n); });

/** Extracts the token from the link of a verification email. */
const tokenOf = (mail: Mail) => /#token=([0-9a-f]{64})/.exec(mail.text)?.[1] ?? "";

/** Registers, verifies the email, and returns the account. */
const registerVerified = async (server: ReturnType<typeof app>) => {
  const account = newAccount();
  const before = mails.length;
  await request(server).post("/auth/register").send(account).expect(202);
  await waitForMails(before + 1);
  const mail = mails.at(-1);
  await request(server).post("/auth/verify-email").send({ token: tokenOf(mail!) }).expect(201);
  return account;
};

describe("POST /auth/register with email verification", () => {
  it("sends a verification link instead of creating the account", async () => {
    const server = app();
    const account = newAccount();

    const res = await request(server).post("/auth/register").send(account).expect(202);

    expect(res.body).toEqual({ verificationSent: true });
    expect(await db.$count(users)).toBe(0);
    await waitForMails(1);
    expect(mails[0]).toMatchObject({ to: account.email, subject: "Confirm your Jobist account" });
    expect(mails[0]?.text).toContain("https://jobist.example/verify#token=");
    expect(mails[0]?.html).toContain(`href="https://jobist.example/verify#token=${tokenOf(mails[0]!)}"`);
  });

  it("answers exactly the same for a taken email, and warns its owner instead", async () => {
    const server = app();
    const existing = await registerVerified(server);
    mails = [];

    const res = await request(server).post("/auth/register").send(newAccount(existing.email.toUpperCase())).expect(202);

    expect(res.body).toEqual({ verificationSent: true });
    await waitForMails(1);
    expect(mails[0]).toMatchObject({ to: existing.email, subject: "Sign-up attempt on your Jobist account" });
    expect(mails[0]?.text).not.toContain("#token=");
    expect(mails[0]?.html).not.toContain("#token=");
    expect(await db.$count(pendingRegistrations)).toBe(0);
  });

  it("writes both emails in the language of the request", async () => {
    const server = app();
    const account = { ...newAccount(), locale: "fr" };
    await request(server).post("/auth/register").send(account).expect(202);
    await waitForMails(1);
    expect(mails[0]?.subject).toBe("Confirmez votre compte Jobist");
    expect(mails[0]?.html).toContain('<html lang="fr">');

    await request(server).post("/auth/verify-email").send({ token: tokenOf(mails[0]!) }).expect(201);
    await request(server).post("/auth/register").send({ ...newAccount(account.email), locale: "fr" }).expect(202);
    await waitForMails(2);
    expect(mails[1]?.subject).toBe("Tentative d’inscription sur votre compte Jobist");
  });

  it("writes in English when it does not know the language, rather than refusing the account", async () => {
    await request(app()).post("/auth/register").send({ ...newAccount(), locale: "de" }).expect(202);
    await waitForMails(1);
    expect(mails[0]?.subject).toBe("Confirm your Jobist account");
  });

  it("still answers 403 to everyone when registration is closed", async () => {
    const server = app({ registrationOpen: false });
    await registerVerified(server); // The first account is always allowed.
    mails = [];

    await request(server).post("/auth/register").send(newAccount()).expect(403);
    expect(mails).toHaveLength(0);
  });

  it("keeps only the latest pending registration of an email", async () => {
    const server = app();
    const email = `${randomUUID()}@example.com`;
    await request(server).post("/auth/register").send(newAccount(email)).expect(202);
    await request(server).post("/auth/register").send(newAccount(email)).expect(202);
    await waitForMails(2);

    await request(server).post("/auth/verify-email").send({ token: tokenOf(mails[0]!) }).expect(401);
    await request(server).post("/auth/verify-email").send({ token: tokenOf(mails[1]!) }).expect(201);
  });
});

describe("email limits", () => {
  it("answers the same over the per-address limit, but sends nothing more", async () => {
    const server = app({ rateLimit: { ...config.rateLimit, mailsPerAddressPerHour: 1 } });
    const email = `${randomUUID()}@example.com`;

    await request(server).post("/auth/register").send(newAccount(email)).expect(202);
    const res = await request(server).post("/auth/register").send(newAccount(email)).expect(202);

    expect(res.body).toEqual({ verificationSent: true });
    await waitForMails(1);
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(mails).toHaveLength(1);
  });
});

describe("POST /auth/verify-email", () => {
  it("creates the account, which can then log in", async () => {
    const server = app();
    const account = newAccount();
    await request(server).post("/auth/register").send(account).expect(202);
    await waitForMails(1);

    const res = await request(server).post("/auth/verify-email").send({ token: tokenOf(mails[0]!) }).expect(201);

    expect(res.body).toEqual({ userId: account.userId, isAdmin: true });
    const login = await request(server).post("/auth/login").send({ email: account.email, authKey: account.authKey });
    expect(login.status).toBe(200);
    expect(login.body).toMatchObject({ userId: account.userId, wrap: account.wraps.password });
  });

  it("accepts a token only once", async () => {
    const server = app();
    await request(server).post("/auth/register").send(newAccount()).expect(202);
    await waitForMails(1);
    const token = tokenOf(mails[0]!);

    await request(server).post("/auth/verify-email").send({ token }).expect(201);
    await request(server).post("/auth/verify-email").send({ token }).expect(401);
  });

  it("rejects an expired, unknown or malformed token", async () => {
    const server = app();
    await request(server).post("/auth/register").send(newAccount()).expect(202);
    await waitForMails(1);
    await db.update(pendingRegistrations).set({ expires_at: new Date(Date.now() - 1000) });

    await request(server).post("/auth/verify-email").send({ token: tokenOf(mails[0]!) }).expect(401);
    await request(server).post("/auth/verify-email").send({ token: randomBytes(32).toString("hex") }).expect(401);
    await request(server).post("/auth/verify-email").send({ token: "nope" }).expect(400);
    expect(await db.$count(users)).toBe(0);
  });

  it("refuses an email registered in the meantime, and keeps the token usable", async () => {
    const server = app();
    const email = `${randomUUID()}@example.com`;
    await request(server).post("/auth/register").send(newAccount(email)).expect(202);
    await waitForMails(1);
    // Inserted directly: through the API, a second registration would replace the pending one.
    await db.insert(users).values({ id: randomUUID(), email, auth_hash: "x", recovery_auth_hash: "x" });

    const res = await request(server).post("/auth/verify-email").send({ token: tokenOf(mails[0]!) }).expect(409);
    expect(res.body).toMatchObject({ message: "account_exists" });
    expect(await db.$count(pendingRegistrations)).toBe(1);
  });
});

describe("POST /auth/forgot-password", () => {
  it("emails the owner of the account, in their language, without any secret", async () => {
    const server = app();
    const { email } = await registerVerified(server);
    mails = [];

    const res = await request(server).post("/auth/forgot-password").send({ email: email.toUpperCase(), locale: "fr" }).expect(200);
    expect(res.body).toEqual({ emailEnabled: true });
    await waitForMails(1);
    expect(mails[0]).toMatchObject({ to: email, subject: "Choisissez un nouveau mot de passe Jobist" });
    expect(mails[0]?.text).toContain(`https://jobist.example/recover#email=${encodeURIComponent(email)}\n`);
  });

  it("answers the same for an unknown address, and sends nothing", async () => {
    const server = app();
    const res = await request(server).post("/auth/forgot-password").send({ email: "ghost@example.com" }).expect(200);
    expect(res.body).toEqual({ emailEnabled: true });
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(mails).toHaveLength(0);
  });

  it("says so when the server sends no email", async () => {
    const withoutMail = buildApp({ db, config: { ...config, mail: null }, logRequests: false });
    const res = await request(withoutMail).post("/auth/forgot-password").send({ email: "a@example.com" }).expect(200);
    expect(res.body).toEqual({ emailEnabled: false });
  });
});

describe("GET /config", () => {
  it("tells clients whether email verification is on", async () => {
    expect((await request(app()).get("/config")).body).toMatchObject({ emailVerification: true });
    const withoutMail = buildApp({ db, config: { ...config, mail: null }, logRequests: false });
    expect((await request(withoutMail).get("/config")).body).toMatchObject({ emailVerification: false });
  });
});
