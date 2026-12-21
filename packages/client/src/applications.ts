/**
 * Job applications, client side: fetched from the API and decrypted here, encrypted here before being sent. Shared by
 * the web app and the browser extension: the requests go through the {@link Api} given.
 */
import {
  computeUrlIndex,
  decryptApplication,
  encryptApplication,
  normalizeUrl,
  type ApplicationKeys,
} from '@jobist/crypto';
import {
  APPLICATION_CONTENT_VERSION,
  type Application,
  type ApplicationContent,
  type CreateApplicationRequest,
  type UpdateApplicationRequest,
} from '@jobist/shared';
import type { Api } from './api';
import { fromB64, toB64 } from './b64';
import { recordStatus, startHistory } from './history';

/** The version of the data key the client encrypts with (a {@link Session}'s, or the extension's unlocked vault). */
export interface KeyVersion {
  dekVersion: number;
}

/** An application as stored by the API, with its decrypted content (`null` if it could not be decrypted). */
export interface ApplicationRow {
  application: Application;
  content: ApplicationContent | null;
}

/** An application whose content could be decrypted. */
export interface DecryptedRow extends ApplicationRow {
  content: ApplicationContent;
}

const decryptRow = async (keys: ApplicationKeys, application: Application): Promise<ApplicationRow> => {
  try {
    const content = await decryptApplication(keys, application.id, application.keyVersion, {
      ciphertext: fromB64(application.ciphertext),
      iv: fromB64(application.iv),
    });
    return { application, content };
  } catch {
    // Wrong key version, tampered data, or written by a newer client with an incompatible shape.
    return { application, content: null };
  }
};

/** Fetches every application of the user and decrypts them, most recently updated first. */
export async function loadApplications(api: Api, keys: ApplicationKeys): Promise<ApplicationRow[]> {
  const applications = await api.get<Application[]>('/applications');
  return Promise.all(applications.map((application) => decryptRow(keys, application)));
}

/** Encrypts a content for an application id, with the URL index used to spot duplicates. */
const seal = async (session: KeyVersion, keys: ApplicationKeys, id: string, content: ApplicationContent) => {
  const { ciphertext, iv } = await encryptApplication(keys, id, session.dekVersion, content);
  return {
    keyVersion: session.dekVersion,
    ciphertext: toB64(ciphertext),
    iv: toB64(iv),
    urlIndex: content.url === undefined ? null : toB64(await computeUrlIndex(keys, content.url)),
  };
};

/** Encrypts and creates an application, starting the history of its status. */
export async function createApplication(
  api: Api,
  session: KeyVersion,
  keys: ApplicationKeys,
  fields: ApplicationContent,
): Promise<DecryptedRow> {
  const id = crypto.randomUUID();
  const content = startHistory(fields);
  const body: CreateApplicationRequest = { id, ...(await seal(session, keys, id, content)) };
  const application = await api.post<Application>('/applications', body);
  return { application, content };
}

/**
 * Encrypts and saves a new version of an application. Sends the revision it was read at: if it changed since (another
 * tab or device), the API refuses with 409 `revision_conflict` instead of overwriting. A change of status is added to
 * the history.
 */
export async function updateApplication(
  api: Api,
  session: KeyVersion,
  keys: ApplicationKeys,
  row: ApplicationRow,
  next: ApplicationContent,
): Promise<DecryptedRow> {
  const { id, revision } = row.application;
  const content = row.content ? recordStatus(row.content, next) : next;
  const body: UpdateApplicationRequest = { revision, ...(await seal(session, keys, id, content)) };
  const application = await api.put<Application>(`/applications/${id}`, body);
  return { application, content };
}

/** Deletes an application, permanently. */
export async function deleteApplication(api: Api, id: string): Promise<void> {
  await api.del(`/applications/${id}`);
}

/**
 * Applications saved for a posting URL, decrypted (undecryptable ones left out). Asks the server by URL index (an HMAC
 * of the normalized URL under a key of the vault): it never learns the URL. For clients that do not hold the whole
 * list (the extension); the web app uses {@link findDuplicates}.
 */
export async function findByUrl(api: Api, keys: ApplicationKeys, url: string): Promise<DecryptedRow[]> {
  const index = encodeURIComponent(toB64(await computeUrlIndex(keys, url)));
  const applications = await api.get<Application[]>(`/applications?urlIndex=${index}`);
  const rows = await Promise.all(applications.map((application) => decryptRow(keys, application)));
  return rows.filter((row): row is DecryptedRow => row.content !== null);
}

/**
 * Whether this client may rewrite a content: not when a newer client wrote it, since this one would drop what it does
 * not know.
 */
export const canEdit = (content: ApplicationContent) => content.v <= APPLICATION_CONTENT_VERSION;

/**
 * The content after an edit: the edited fields replace the old ones (an `undefined` one removes it), and properties
 * this client does not know, written by a newer one, are kept.
 */
export const editedContent = (original: ApplicationContent, changes: ContentChanges): ApplicationContent =>
  Object.fromEntries(
    Object.entries({ ...original, ...changes, v: original.v }).filter(([, value]) => value !== undefined),
  ) as ApplicationContent;

/** The fields a form edits: the required ones, and the optional ones (`undefined` when emptied). */
export type ContentChanges = Pick<ApplicationContent, 'company' | 'position' | 'status'> &
  Partial<Record<'url' | 'location' | 'salary' | 'appliedAt' | 'description' | 'notes', string | undefined>>;

/**
 * Applications already saved with the same posting URL (after normalization). The web app holds the whole list in
 * clear, so it compares URLs directly; `urlIndex` is for clients that do not (the extension).
 */
export function findDuplicates(rows: ApplicationRow[], url: string): ApplicationRow[] {
  let normalized: string;
  try {
    normalized = normalizeUrl(url);
  } catch {
    return [];
  }
  return rows.filter(({ content }) => {
    if (content?.url === undefined) return false;
    try {
      return normalizeUrl(content.url) === normalized;
    } catch {
      return false;
    }
  });
}
