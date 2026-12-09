/**
 * Storage of job applications. The server only handles the encrypted envelope: the content (company, position,
 * status…) is encrypted by the client with its DEK, and never seen in clear here.
 *
 * @module
 */
import type { Application, CreateApplicationRequest, UpdateApplicationRequest } from "@jobist/shared";
import { and, eq, sql } from "drizzle-orm";
import type { Db } from "../../db/client";
import { applications } from "../../db/schema";
import { HttpError } from "../../lib/http-error";

const fromB64 = (value: string) => Buffer.from(value, "base64");
const toB64 = (bytes: Uint8Array) => Buffer.from(bytes).toString("base64");

type Row = typeof applications.$inferSelect;

/** Converts a database row to the API shape. */
const toApplication = (row: Row): Application => ({
  id: row.id,
  keyVersion: row.key_version,
  ciphertext: toB64(row.ciphertext),
  iv: toB64(row.iv),
  urlIndex: row.url_index ? toB64(row.url_index) : null,
  revision: row.revision,
  createdAt: row.created_at.toISOString(),
  updatedAt: row.updated_at.toISOString(),
});

/** Encrypted columns, from a create or update request. */
const encryptedColumns = (req: CreateApplicationRequest | UpdateApplicationRequest) => ({
  key_version: req.keyVersion,
  ciphertext: fromB64(req.ciphertext),
  iv: fromB64(req.iv),
  url_index: req.urlIndex === null ? null : fromB64(req.urlIndex),
});

/** Owner of the request: the authenticated user, and the version of their current DEK. */
export interface Owner {
  userId: string;
  dekVersion: number;
}

/**
 * Handles every `/applications` operation, always scoped to one user: an application of another user behaves
 * exactly like one that does not exist (404), so its existence is not revealed.
 */
export class ApplicationsService {
  constructor(private readonly db: Db) {}

  /** Applications of the user, most recently updated first. With `urlIndex`, only those with that URL. */
  public async list(owner: Owner, urlIndex?: string): Promise<Application[]> {
    const rows = await this.db
      .select()
      .from(applications)
      .where(
        and(
          eq(applications.user_id, owner.userId),
          urlIndex === undefined ? undefined : eq(applications.url_index, fromB64(urlIndex)),
        ),
      )
      .orderBy(sql`${applications.updated_at} DESC`);
    return rows.map(toApplication);
  }

  /**
   * Creates an application, at revision 1.
   *
   * @throws {@link HttpError} 400 `stale_key_version` if not encrypted with the user's current DEK.
   * @throws {@link HttpError} 409 `application_exists` if the ID is already taken.
   */
  public async create(owner: Owner, req: CreateApplicationRequest): Promise<Application> {
    checkKeyVersion(owner, req.keyVersion);
    const [row] = await this.db
      .insert(applications)
      .values({ id: req.id, user_id: owner.userId, ...encryptedColumns(req) })
      .onConflictDoNothing()
      .returning();
    if (!row) throw new HttpError(409, "application_exists");
    return toApplication(row);
  }

  /**
   * Replaces the encrypted content of an application, if `req.revision` is still the current revision
   * (optimistic locking), and increments the revision.
   *
   * @throws {@link HttpError} 400 `stale_key_version` if not encrypted with the user's current DEK.
   * @throws {@link HttpError} 404 `not_found` if the application does not exist for this user.
   * @throws {@link HttpError} 409 `revision_conflict` if it was modified in the meantime; `details.current` holds
   *   the current version, for the client to merge.
   */
  public async update(owner: Owner, id: string, req: UpdateApplicationRequest): Promise<Application> {
    checkKeyVersion(owner, req.keyVersion);
    const [row] = await this.db
      .update(applications)
      .set({ ...encryptedColumns(req), revision: sql`${applications.revision} + 1`, updated_at: sql`now()` })
      .where(and(this.owned(owner, id), eq(applications.revision, req.revision)))
      .returning();
    if (row) return toApplication(row);

    const [current] = await this.db.select().from(applications).where(this.owned(owner, id));
    if (!current) throw new HttpError(404, "not_found");
    throw new HttpError(409, "revision_conflict", { current: toApplication(current) });
  }

  /**
   * Deletes an application, permanently.
   *
   * @throws {@link HttpError} 404 `not_found` if the application does not exist for this user.
   */
  public async remove(owner: Owner, id: string): Promise<void> {
    const deleted = await this.db.delete(applications).where(this.owned(owner, id)).returning({ id: applications.id });
    if (deleted.length === 0) throw new HttpError(404, "not_found");
  }

  /** Condition matching the application `id` of the user. */
  private owned(owner: Owner, id: string) {
    return and(eq(applications.id, id), eq(applications.user_id, owner.userId));
  }
}

/** Writes must use the current DEK: content encrypted with an older one could not be read back after a rotation. */
const checkKeyVersion = (owner: Owner, keyVersion: number) => {
  if (keyVersion !== owner.dekVersion) throw new HttpError(400, "stale_key_version");
};
