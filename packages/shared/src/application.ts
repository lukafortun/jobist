/**
 * Model of a job application. It exists in two forms:
 *
 * - {@link ApplicationContent}: the actual data (company, position, status…), in clear. It only exists on the
 *   clients (web app, extension), which serialize it to JSON and encrypt it with the DEK (AES-256-GCM).
 * - {@link Application}: the envelope the API stores and returns. The server sees the ciphertext, never the content.
 *
 * ```text
 * ApplicationContent ──JSON──► AES-GCM(DEK) ──► ciphertext + iv ──► Application (API)
 * ```
 *
 * @module
 */
import { Type, type Static } from "typebox";
import { Bytes, Uuid } from "./schemas";

// ---------------------------------------------------------------------------------------------------------------------
// Content (client side only)
// ---------------------------------------------------------------------------------------------------------------------

/** Current version of {@link ApplicationContent}. Bump it when the shape changes, and migrate older versions on read. */
export const APPLICATION_CONTENT_VERSION = 1;

/** Stages of an application, in pipeline order. */
export const APPLICATION_STATUSES = ["saved", "applied", "interview", "offer", "accepted", "rejected", "withdrawn"] as const;

/**
 * Stage of an application:
 * - `saved`: spotted, not applied yet;
 * - `applied`: application sent;
 * - `interview`: in the interview process;
 * - `offer`: offer received;
 * - `accepted`: offer accepted;
 * - `rejected`: refused by the company;
 * - `withdrawn`: abandoned by the user.
 */
export const ApplicationStatus = Type.Union([
  Type.Literal("saved"),
  Type.Literal("applied"),
  Type.Literal("interview"),
  Type.Literal("offer"),
  Type.Literal("accepted"),
  Type.Literal("rejected"),
  Type.Literal("withdrawn"),
]);
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

/** Calendar date, `YYYY-MM-DD` (no time, no time zone). */
export const DateOnly = Type.String({ pattern: "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])$" });

/** Short free text: 1 to 200 characters. */
const Line = Type.String({ minLength: 1, maxLength: 200 });

/** A status an application reached, and when. No date when it is not known. */
export const StatusChange = Type.Object({ status: ApplicationStatus, date: Type.Optional(DateOnly) });
export type StatusChange = Static<typeof StatusChange>;

/**
 * Content of an application, as encrypted by the client. Never sent in clear.
 *
 * Unknown properties are allowed, so that a client that is not up to date can still read a record written by a newer
 * one. Such a client must not rewrite a record whose `v` is greater than {@link APPLICATION_CONTENT_VERSION}.
 */
export const ApplicationContent = Type.Object({
  /** Version of this shape ({@link APPLICATION_CONTENT_VERSION}). */
  v: Type.Integer({ minimum: 1 }),
  /** Company name. */
  company: Line,
  /** Job title. */
  position: Line,
  /** Current stage. */
  status: ApplicationStatus,
  /** URL of the job posting (http or https). Also used, normalized, to compute `urlIndex`. */
  url: Type.Optional(Type.String({ maxLength: 2048, pattern: "^https?://" })),
  /**
   * Full text of the job posting, as copied from it: postings get taken down. 30,000 characters at most; with long
   * notes too, the whole content must still fit in {@link APPLICATION_CONTENT_MAX_BYTES}.
   */
  description: Type.Optional(Type.String({ maxLength: 30_000 })),
  /** City, country, "Remote"… */
  location: Type.Optional(Line),
  /** Salary, as free text ("45-50k€", "600€/day"…). */
  salary: Type.Optional(Line),
  /** Date the application was sent. */
  appliedAt: Type.Optional(DateOnly),
  /**
   * Statuses the application went through, oldest first, the current one included. Kept by the clients at each change,
   * for the statistics. Missing on applications saved before it existed and not changed since.
   */
  statusHistory: Type.Optional(Type.Array(StatusChange, { maxItems: 50 })),
  /** Free notes (Markdown). */
  notes: Type.Optional(Type.String({ maxLength: 20_000 })),
});
export type ApplicationContent = Static<typeof ApplicationContent>;

// ---------------------------------------------------------------------------------------------------------------------
// Envelope (API contract)
// ---------------------------------------------------------------------------------------------------------------------

/** Maximum size of the serialized content, in bytes: the ciphertext is that plus the 16-byte GCM tag. */
export const APPLICATION_CONTENT_MAX_BYTES = 64 * 1024;

/** Encrypted {@link ApplicationContent}: AES-256-GCM output, ciphertext followed by the 16-byte tag. */
const Ciphertext = Bytes(17, APPLICATION_CONTENT_MAX_BYTES + 16);

/** Encrypted fields, sent by the client at creation and at each update. */
const EncryptedFields = {
  /** Version of the DEK that encrypted `ciphertext` (the user's `dekVersion`). */
  keyVersion: Type.Integer({ minimum: 1 }),
  ciphertext: Ciphertext,
  /** Random 12-byte IV, new at every encryption. */
  iv: Bytes(12),
  /**
   * HMAC-SHA-256 of the normalized URL, with a key derived from the DEK: lets a client find duplicates (same posting
   * saved twice) without the server learning the URL. Duplicates are allowed: clients only warn about them.
   * `null` if the application has no URL.
   */
  urlIndex: Type.Union([Bytes(32), Type.Null()]),
};

/** Body of `POST /applications`. The client generates the `id`. */
export const CreateApplicationRequest = Type.Object({ id: Uuid, ...EncryptedFields });
export type CreateApplicationRequest = Static<typeof CreateApplicationRequest>;

/**
 * Body of `PUT /applications/:id`. `revision` is the revision the client modified: if the server has a newer one,
 * the update is refused (409) and the client must merge.
 */
export const UpdateApplicationRequest = Type.Object({ revision: Type.Integer({ minimum: 1 }), ...EncryptedFields });
export type UpdateApplicationRequest = Static<typeof UpdateApplicationRequest>;

/**
 * Query of `GET /applications`. With `urlIndex`, returns only the applications with that URL: lets a client that
 * does not hold the whole list (the extension) check for a duplicate before saving.
 */
export const ListApplicationsQuery = Type.Object({ urlIndex: Type.Optional(Bytes(32)) });
export type ListApplicationsQuery = Static<typeof ListApplicationsQuery>;

/** Application as returned by the API. Dates are ISO 8601 strings. Deletion is permanent: there is no trash. */
export interface Application {
  id: string;
  keyVersion: number;
  ciphertext: string;
  iv: string;
  urlIndex: string | null;
  /** Incremented at each update (optimistic locking). */
  revision: number;
  createdAt: string;
  updatedAt: string;
}
