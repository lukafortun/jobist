/**
 * Authentication business logic: account creation, login, and account recovery.
 *
 * The server never sees passwords or the data encryption key (DEK). Clients derive an
 * `authKey` (and a `recoveryAuthKey`) locally and send the DEK only in wrapped (encrypted) form.
 *
 * @module
 */
import { createHmac } from "node:crypto";
import { and, eq, gt, isNull, ne, or, sql } from "drizzle-orm";
import type { Config } from "../../config/env";
import type { Db } from "../../db/client";
import { deviceTokens, keyWraps, pendingRegistrations, recoveryTokens, sessions, users } from "../../db/schema";
import { hashSecret, hashToken, newToken, verifySecret } from "../../lib/crypto";
import { HttpError } from "../../lib/http-error";
import { toMailLocale } from "../../lib/mail/locale";
import type { Mail, Mailer } from "../../lib/mailer";
import { logger } from "../../logger";
import { alreadyRegisteredMail, forgotPasswordMail, verificationMail } from "./auth.mails";
import type {
  ChangePasswordRequest,
  DeviceLoginResponse,
  ForgotPasswordResponse,
  KdfParams,
  LoginResponse,
  MeResponse,
  NewKeys,
  PasswordWrap,
  PreloginResponse,
  RecoveryResponse,
  RegisterRequest,
  RegisterResponse,
  VerificationSentResponse,
  Wraps,
} from "./auth.schemas";

/** Argon2 parameters offered to new accounts, and returned for unknown emails. */
const DEFAULT_KDF: KdfParams = { alg: "argon2id", m: 65536, t: 3, p: 1 };

/** Advisory lock ID that serializes registrations, so only one account can become the first admin. */
const REGISTER_LOCK = 7_310_001;

/** `sessions.last_seen_at` is refreshed at most this often, to avoid a database write on every request. */
const LAST_SEEN_RESOLUTION_MS = 5 * 60 * 1000;

/** Account behind an authenticated request (see `auth.middleware.ts`). */
export interface AuthContext {
  userId: string;
  email: string;
  isAdmin: boolean;
  /** Version of the current DEK: data encrypted with an older one must be re-encrypted. */
  dekVersion: number;
}

const fromB64 = (value: string) => Buffer.from(value, "base64");
const toB64 = (bytes: Uint8Array) => Buffer.from(bytes).toString("base64");
const normalizeEmail = (email: string) => email.trim().toLowerCase();

/** Converts the wraps sent by the client into `key_wraps` rows for the given DEK version. */
const wrapRows = (userId: string, dekVersion: number, { password, recovery }: Wraps) => [
  {
    user_id: userId,
    dek_version: dekVersion,
    type: "password" as const,
    wrapped_key: fromB64(password.wrappedKey),
    iv: fromB64(password.iv),
    kdf_salt: fromB64(password.kdfSalt),
    kdf_params: password.kdfParams,
  },
  {
    user_id: userId,
    dek_version: dekVersion,
    type: "recovery" as const,
    wrapped_key: fromB64(recovery.wrappedKey),
    iv: fromB64(recovery.iv),
  },
];

/** Transaction handle, as passed to the callback of `db.transaction`. */
type Transaction = Parameters<Parameters<Db["transaction"]>[0]>[0];

/** An account to create, with its secrets already hashed and its email normalized. */
interface NewAccount {
  userId: string;
  email: string;
  authHash: string;
  recoveryAuthHash: string;
  wraps: Wraps;
}

/** SQL condition matching an unexpired recovery token. */
const validRecoveryToken = (token: string) =>
  and(eq(recoveryTokens.token_hash, hashToken(fromB64(token))), gt(recoveryTokens.expires_at, sql`now()`));

/**
 * Handles every `/auth` operation. All byte values (keys, wraps, salts, tokens) are base64 strings.
 *
 * Errors meant for the client are thrown as {@link "lib/http-error"!HttpError}; the error handler of `server.ts` turns them into HTTP responses.
 */
export class AuthService {
  /**
   * @param mailer - Required when `config.mail` is set: sends the emails of registration and of forgotten passwords.
   */
  constructor(
    private readonly db: Db,
    private readonly config: Config,
    private readonly mailer: Mailer | null = null,
  ) {}

  /**
   * Returns the salt and Argon2 parameters the client needs to derive its keys from the password.
   *
   * For an unknown email, returns a fake salt derived from the email with an HMAC: it is stable
   * across calls and unpredictable, so the response does not reveal whether the account exists.
   */
  public async prelogin(email: string): Promise<PreloginResponse> {
    const user = await this.findUser(email);
    if (!user) {
      const salt = createHmac("sha256", this.config.preloginSecret).update(normalizeEmail(email)).digest();
      return { kdfSalt: toB64(salt.subarray(0, 16)), kdfParams: DEFAULT_KDF };
    }
    const { kdfSalt, kdfParams } = await this.findWrap(user.id, "password", user.dek_version);
    return { kdfSalt, kdfParams };
  }

  /**
   * Registers an account. Two modes, depending on whether email sending is configured (`config.mail`):
   *
   * - **without email**: creates the account right away, with its two DEK wraps at DEK version 1 (201).
   * - **with email**: answers {@link VerificationSentResponse} (202) in every case, so the response does not reveal
   *   whether the email already has an account. If it is free, the registration is kept pending and a verification
   *   link is sent ({@link verifyEmail} creates the account). If it is taken, its owner is warned by email instead.
   *   The email is in the language of the request (`locale`).
   *
   * The very first account becomes admin, and is accepted even when registration is closed.
   *
   * @throws {@link "lib/http-error"!HttpError} 403 `registration_closed` if registration is closed and an account already exists.
   * @throws {@link "lib/http-error"!HttpError} 409 `account_exists` (without email only) if the email or user ID is already taken.
   */
  public async register(req: RegisterRequest): Promise<RegisterResponse | VerificationSentResponse> {
    // Hashed first, in both modes and for taken emails too: the response time does not depend on the email.
    const [authHash, recoveryAuthHash] = await Promise.all([
      hashSecret(fromB64(req.authKey)),
      hashSecret(fromB64(req.recoveryAuthKey)),
    ]);
    const account = { userId: req.userId, email: normalizeEmail(req.email), authHash, recoveryAuthHash, wraps: req.wraps };

    if (!this.config.mail) return this.db.transaction((tx) => this.insertAccount(tx, account));

    // Same answer for every email, decided before looking at it.
    if (!this.config.registrationOpen && (await this.db.$count(users)) > 0) {
      throw new HttpError(403, "registration_closed");
    }
    const locale = toMailLocale(req.locale);
    if (await this.findUser(account.email)) {
      this.sendInBackground(alreadyRegisteredMail(account.email, this.config.mail.publicUrl, locale));
      return { verificationSent: true };
    }

    const token = newToken();
    const expiresAt = new Date(Date.now() + this.config.mail.verificationTtlSeconds * 1000);
    await this.db.transaction(async (tx) => {
      // One pending registration per email: the latest one wins.
      await tx.delete(pendingRegistrations).where(eq(pendingRegistrations.email, account.email));
      await tx.insert(pendingRegistrations).values({
        token_hash: hashToken(token),
        user_id: account.userId,
        email: account.email,
        auth_hash: authHash,
        recovery_auth_hash: recoveryAuthHash,
        wraps: account.wraps,
        expires_at: expiresAt,
      });
    });
    this.sendInBackground(verificationMail(account.email, this.config.mail.publicUrl, locale, token.toString("hex")));
    return { verificationSent: true };
  }

  /**
   * Consumes a verification token and creates the pending account.
   *
   * @throws {@link "lib/http-error"!HttpError} 401 `invalid_verification_token` if the token is unknown, expired, or already used.
   * @throws {@link "lib/http-error"!HttpError} 403 `registration_closed` if registration was closed in the meantime.
   * @throws {@link "lib/http-error"!HttpError} 409 `account_exists` if the email was registered in the meantime.
   */
  public async verifyEmail(token: string): Promise<RegisterResponse> {
    return this.db.transaction(async (tx) => {
      // Atomic delete: a token works once. Rolled back with the rest if the account cannot be created.
      const [pending] = await tx
        .delete(pendingRegistrations)
        .where(
          and(
            eq(pendingRegistrations.token_hash, hashToken(Buffer.from(token, "hex"))),
            gt(pendingRegistrations.expires_at, sql`now()`),
          ),
        )
        .returning();
      if (!pending) throw new HttpError(401, "invalid_verification_token");
      return this.insertAccount(tx, {
        userId: pending.user_id,
        email: pending.email,
        authHash: pending.auth_hash,
        recoveryAuthHash: pending.recovery_auth_hash,
        wraps: pending.wraps as Wraps,
      });
    });
  }

  /**
   * Inserts an account and its wraps at DEK version 1. Registrations are serialized with an advisory lock, so only
   * one account can become the first admin.
   */
  private async insertAccount(
    tx: Transaction,
    { userId, email, authHash, recoveryAuthHash, wraps }: NewAccount,
  ): Promise<RegisterResponse> {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(${REGISTER_LOCK})`);

    const isFirst = (await tx.$count(users)) === 0;
    if (!isFirst && !this.config.registrationOpen) throw new HttpError(403, "registration_closed");

    const taken = await tx.$count(users, or(eq(users.id, userId), eq(users.email, email)));
    if (taken > 0) throw new HttpError(409, "account_exists");

    await tx.insert(users).values({
      id: userId,
      email,
      auth_hash: authHash,
      recovery_auth_hash: recoveryAuthHash,
      is_admin: isFirst,
    });
    await tx.insert(keyWraps).values(wrapRows(userId, 1, wraps));
    return { userId, isAdmin: isFirst };
  }

  /** Sends an email without waiting for it, so the response time does not depend on the SMTP server. */
  private sendInBackground(mail: Mail) {
    if (!this.mailer) throw new Error("Email is configured but no mailer was provided");
    this.mailer.send(mail).catch((err: unknown) => {
      logger.error({ err, subject: mail.subject }, "Could not send email");
    });
  }

  /**
   * Checks the auth key, opens a session, and returns the password wrap of the current DEK.
   *
   * @param userAgent - Stored with the session (truncated to 512 characters) to help users recognize it.
   * @returns The response body, plus the session token (base64url) that the route sets as a cookie.
   * @throws {@link "lib/http-error"!HttpError} 401 `invalid_credentials` for a wrong key or an unknown email.
   */
  public async login(
    email: string,
    authKey: string,
    userAgent: string | undefined,
  ): Promise<LoginResponse & { session: { token: string; expiresAt: Date } }> {
    const user = await this.findUser(email);
    // Verified even when the email is unknown, so both cases take the same time.
    if (!(await verifySecret(fromB64(authKey), user?.auth_hash)) || !user) {
      throw new HttpError(401, "invalid_credentials");
    }
    const wrap = await this.findWrap(user.id, "password", user.dek_version);
    const token = newToken();
    const expiresAt = new Date(Date.now() + this.config.sessionTtlSeconds * 1000);
    await this.db.insert(sessions).values({
      token_hash: hashToken(token),
      user_id: user.id,
      user_agent: userAgent?.slice(0, 512) ?? null,
      expires_at: expiresAt,
    });

    return {
      session: { token: token.toString("base64url"), expiresAt },
      userId: user.id,
      dekVersion: user.dek_version,
      wrap,
    };
  }

  /**
   * Like {@link login}, for a device (browser extension): instead of a session cookie, issues a device token, valid
   * until it is revoked (by logging out from the device, a change of password, or a recovery). Only its SHA-256 is stored.
   *
   * @throws {@link "lib/http-error"!HttpError} 401 `invalid_credentials` for a wrong key or an unknown email.
   */
  public async deviceLogin(email: string, authKey: string, deviceName: string): Promise<DeviceLoginResponse> {
    const user = await this.findUser(email);
    // Verified even when the email is unknown, so both cases take the same time.
    if (!(await verifySecret(fromB64(authKey), user?.auth_hash)) || !user) {
      throw new HttpError(401, "invalid_credentials");
    }
    const wrap = await this.findWrap(user.id, "password", user.dek_version);
    const token = newToken();
    const [device] = await this.db
      .insert(deviceTokens)
      .values({ user_id: user.id, name: deviceName, token_hash: hashToken(token) })
      .returning({ id: deviceTokens.id });
    if (!device) throw new Error("device token not inserted");
    return {
      deviceId: device.id,
      deviceToken: token.toString("base64url"),
      userId: user.id,
      dekVersion: user.dek_version,
      wrap,
    };
  }

  /**
   * Emails the owner of an account how to choose a new password, if this server sends emails.
   *
   * The email holds no secret: only the recovery key gives access to the account, since the server cannot decrypt the
   * data. Neither the response nor its delay tells whether the account exists: it is looked up in the background.
   */
  public forgotPassword(email: string, locale: string | undefined): ForgotPasswordResponse {
    const { mail } = this.config;
    if (!mail) return { emailEnabled: false };
    this.findUser(email)
      .then((user) => {
        if (user) this.sendInBackground(forgotPasswordMail(user.email, mail.publicUrl, toMailLocale(locale)));
      })
      .catch((err: unknown) => {
        logger.error({ err }, "Could not look up the account of a forgotten password");
      });
    return { emailEnabled: true };
  }

  /**
   * Checks the recovery auth key and issues a short-lived, single-use recovery token,
   * along with the recovery wrap so the client can unlock its DEK.
   *
   * Issuing a new token invalidates the previous one.
   *
   * @throws {@link "lib/http-error"!HttpError} 401 `invalid_credentials` for a wrong key or an unknown email.
   */
  public async startRecovery(email: string, recoveryAuthKey: string): Promise<RecoveryResponse> {
    const user = await this.findUser(email);
    if (!(await verifySecret(fromB64(recoveryAuthKey), user?.recovery_auth_hash)) || !user) {
      throw new HttpError(401, "invalid_credentials");
    }
    const { wrappedKey, iv } = await this.findWrap(user.id, "recovery", user.dek_version);
    const token = newToken();
    const expiresAt = new Date(Date.now() + this.config.recoveryTokenTtlSeconds * 1000);
    await this.db.transaction(async (tx) => {
      // Only one active token per account.
      await tx.delete(recoveryTokens).where(eq(recoveryTokens.user_id, user.id));
      await tx.insert(recoveryTokens).values({ token_hash: hashToken(token), user_id: user.id, expires_at: expiresAt });
    });

    return {
      recoveryToken: toB64(token),
      expiresAt: expiresAt.toISOString(),
      dekVersion: user.dek_version,
      wrap: { wrappedKey, iv },
    };
  }

  /**
   * Consumes a recovery token and replaces the account's keys: new auth key hashes and
   * new wraps for the current DEK version (the DEK itself does not change).
   *
   * Then revokes all access: sessions are deleted and device tokens are revoked.
   *
   * @throws {@link "lib/http-error"!HttpError} 401 `invalid_recovery_token` if the token is unknown, expired, or already used.
   */
  public async completeRecovery(recoveryToken: string, { authKey, recoveryAuthKey, wraps }: NewKeys): Promise<void> {
    // Cheap check before the Argon2 hashes, so they are not offered to anyone.
    if ((await this.db.$count(recoveryTokens, validRecoveryToken(recoveryToken))) === 0) {
      throw new HttpError(401, "invalid_recovery_token");
    }
    const [authHash, recoveryAuthHash] = await Promise.all([
      hashSecret(fromB64(authKey)),
      hashSecret(fromB64(recoveryAuthKey)),
    ]);

    await this.db.transaction(async (tx) => {
      // Atomic delete: two concurrent requests cannot use the same token.
      const [token] = await tx
        .delete(recoveryTokens)
        .where(validRecoveryToken(recoveryToken))
        .returning({ userId: recoveryTokens.user_id });
      if (!token) throw new HttpError(401, "invalid_recovery_token");
      const { userId } = token;

      const [user] = await tx
        .update(users)
        .set({ auth_hash: authHash, recovery_auth_hash: recoveryAuthHash, updated_at: sql`now()` })
        .where(eq(users.id, userId))
        .returning({ dekVersion: users.dek_version });
      if (!user) throw new HttpError(401, "invalid_recovery_token");
      const { dekVersion } = user;

      await tx.delete(keyWraps).where(and(eq(keyWraps.user_id, userId), eq(keyWraps.dek_version, dekVersion)));
      await tx.insert(keyWraps).values(wrapRows(userId, dekVersion, wraps));

      await tx.delete(sessions).where(eq(sessions.user_id, userId));
      await tx.delete(recoveryTokens).where(eq(recoveryTokens.user_id, userId));
      await tx
        .update(deviceTokens)
        .set({ revoked_at: sql`now()` })
        .where(and(eq(deviceTokens.user_id, userId), isNull(deviceTokens.revoked_at)));
    });
  }

  /**
   * Resolves a session token (the `session` cookie, base64url) to its account.
   *
   * Refreshes `last_seen_at` when it is older than {@link LAST_SEEN_RESOLUTION_MS}.
   *
   * @returns `null` if the token is malformed, unknown, or expired.
   */
  public async authenticate(sessionToken: string): Promise<AuthContext | null> {
    const token = Buffer.from(sessionToken, "base64url");
    if (token.length !== 32) return null;
    const tokenHash = hashToken(token);

    const [row] = await this.db
      .select({
        userId: users.id,
        email: users.email,
        isAdmin: users.is_admin,
        dekVersion: users.dek_version,
        lastSeenAt: sessions.last_seen_at,
      })
      .from(sessions)
      .innerJoin(users, eq(users.id, sessions.user_id))
      .where(and(eq(sessions.token_hash, tokenHash), gt(sessions.expires_at, sql`now()`)));
    if (!row) return null;

    const { lastSeenAt, ...auth } = row;
    if (Date.now() - lastSeenAt.getTime() > LAST_SEEN_RESOLUTION_MS) {
      await this.db.update(sessions).set({ last_seen_at: sql`now()` }).where(eq(sessions.token_hash, tokenHash));
    }
    return auth;
  }

  /**
   * Account of a device token that is not revoked. Refreshes `last_used_at` when it is older than
   * {@link LAST_SEEN_RESOLUTION_MS}.
   *
   * @returns `null` if the token is malformed, unknown, or revoked.
   */
  public async authenticateDevice(deviceToken: string): Promise<AuthContext | null> {
    const token = Buffer.from(deviceToken, "base64url");
    if (token.length !== 32) return null;
    const tokenHash = hashToken(token);

    const [row] = await this.db
      .select({
        userId: users.id,
        email: users.email,
        isAdmin: users.is_admin,
        dekVersion: users.dek_version,
        lastUsedAt: deviceTokens.last_used_at,
      })
      .from(deviceTokens)
      .innerJoin(users, eq(users.id, deviceTokens.user_id))
      .where(and(eq(deviceTokens.token_hash, tokenHash), isNull(deviceTokens.revoked_at)));
    if (!row) return null;

    const { lastUsedAt, ...auth } = row;
    if (!lastUsedAt || Date.now() - lastUsedAt.getTime() > LAST_SEEN_RESOLUTION_MS) {
      await this.db.update(deviceTokens).set({ last_used_at: sql`now()` }).where(eq(deviceTokens.token_hash, tokenHash));
    }
    return auth;
  }

  /** Revokes a device token. Does nothing if the token is malformed, unknown or already revoked. */
  public async revokeDevice(deviceToken: string): Promise<void> {
    const token = Buffer.from(deviceToken, "base64url");
    if (token.length !== 32) return;
    await this.db
      .update(deviceTokens)
      .set({ revoked_at: sql`now()` })
      .where(and(eq(deviceTokens.token_hash, hashToken(token)), isNull(deviceTokens.revoked_at)));
  }

  /**
   * Account of the current session, with its password wrap: a client whose DEK was locked (page reloaded, idle
   * timeout…) can unlock it again with the password only, without logging in again.
   *
   * Returning the wrap to a session holder exposes nothing new: it only opens with the password.
   */
  public async me(auth: AuthContext): Promise<MeResponse> {
    return { ...auth, wrap: await this.findWrap(auth.userId, "password", auth.dekVersion) };
  }

  /**
   * Replaces the password of an account: its auth key hash, and the password wrap of the current DEK. The DEK and the
   * recovery key do not change.
   *
   * Then revokes every other access, in case the old password was known to someone: the other sessions, all the
   * device tokens, and any recovery in progress.
   *
   * @param currentSession - Token of the session that asks (the `session` cookie): the only one kept.
   * @throws {@link "lib/http-error"!HttpError} 401 `invalid_credentials` if the current auth key is wrong.
   */
  public async changePassword(
    { userId, dekVersion }: AuthContext,
    { authKey, newAuthKey, wrap }: ChangePasswordRequest,
    currentSession: string | undefined,
  ): Promise<void> {
    const [user] = await this.db.select({ auth_hash: users.auth_hash }).from(users).where(eq(users.id, userId));
    if (!(await verifySecret(fromB64(authKey), user?.auth_hash)) || !user) throw new HttpError(401, "invalid_credentials");
    const authHash = await hashSecret(fromB64(newAuthKey));

    await this.db.transaction(async (tx) => {
      // Only if the keys are still those just checked: a recovery or another change may have finished meanwhile.
      const updated = await tx
        .update(users)
        .set({ auth_hash: authHash, updated_at: sql`now()` })
        .where(and(eq(users.id, userId), eq(users.auth_hash, user.auth_hash), eq(users.dek_version, dekVersion)))
        .returning({ id: users.id });
      if (updated.length === 0) throw new HttpError(401, "invalid_credentials");

      await tx
        .update(keyWraps)
        .set({
          wrapped_key: fromB64(wrap.wrappedKey),
          iv: fromB64(wrap.iv),
          kdf_salt: fromB64(wrap.kdfSalt),
          kdf_params: wrap.kdfParams,
        })
        .where(and(eq(keyWraps.user_id, userId), eq(keyWraps.type, "password"), eq(keyWraps.dek_version, dekVersion)));

      const others =
        currentSession === undefined
          ? undefined
          : ne(sessions.token_hash, hashToken(Buffer.from(currentSession, "base64url")));
      await tx.delete(sessions).where(and(eq(sessions.user_id, userId), others));
      await tx.delete(recoveryTokens).where(eq(recoveryTokens.user_id, userId));
      await tx
        .update(deviceTokens)
        .set({ revoked_at: sql`now()` })
        .where(and(eq(deviceTokens.user_id, userId), isNull(deviceTokens.revoked_at)));
    });
  }

  /**
   * Deletes an account, permanently: its keys, sessions, devices and applications go with it (cascade).
   *
   * @throws {@link "lib/http-error"!HttpError} 401 `invalid_credentials` if the auth key is wrong.
   */
  public async deleteAccount(userId: string, authKey: string): Promise<void> {
    const [user] = await this.db.select({ auth_hash: users.auth_hash }).from(users).where(eq(users.id, userId));
    if (!(await verifySecret(fromB64(authKey), user?.auth_hash))) throw new HttpError(401, "invalid_credentials");
    await this.db.delete(users).where(eq(users.id, userId));
  }

  /** Deletes the session of a token. Does nothing if the token is malformed or unknown. */
  public async logout(sessionToken: string): Promise<void> {
    const token = Buffer.from(sessionToken, "base64url");
    if (token.length !== 32) return;
    await this.db.delete(sessions).where(eq(sessions.token_hash, hashToken(token)));
  }

  /** Finds a user by email, after normalization. */
  private async findUser(email: string) {
    const [user] = await this.db.select().from(users).where(eq(users.email, normalizeEmail(email)));
    return user;
  }

  /**
   * Loads a DEK wrap, encoded for the client. `kdfSalt` and `kdfParams` are only meaningful for
   * the `password` wrap.
   *
   * @throws Error if the wrap is missing, which would mean inconsistent data.
   */
  private async findWrap(userId: string, type: "password" | "recovery", dekVersion: number): Promise<PasswordWrap> {
    const [wrap] = await this.db
      .select()
      .from(keyWraps)
      .where(and(eq(keyWraps.user_id, userId), eq(keyWraps.type, type), eq(keyWraps.dek_version, dekVersion)));
    if (!wrap) throw new Error(`Missing "${type}" wrap for user ${userId}`);
    return {
      wrappedKey: toB64(wrap.wrapped_key),
      iv: toB64(wrap.iv),
      // Always present for a "password" wrap (enforced by a database constraint).
      kdfSalt: wrap.kdf_salt ? toB64(wrap.kdf_salt) : "",
      kdfParams: wrap.kdf_params as KdfParams,
    };
  }
}
