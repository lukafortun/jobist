/**
 * Job applications, client side: fetched from the API and decrypted here, encrypted here before being sent.
 */
import {
  computeUrlIndex,
  decryptApplication,
  encryptApplication,
  normalizeUrl,
  type ApplicationKeys,
} from '@jobist/crypto';
import type { Application, ApplicationContent, CreateApplicationRequest } from '@jobist/shared';
import { get, post } from './api';
import { fromB64, toB64 } from './b64';
import type { Session } from './auth';

/** An application as stored by the API, with its decrypted content (`null` if it could not be decrypted). */
export interface ApplicationRow {
  application: Application;
  content: ApplicationContent | null;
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
export async function loadApplications(keys: ApplicationKeys): Promise<ApplicationRow[]> {
  const applications = await get<Application[]>('/applications');
  return Promise.all(applications.map((application) => decryptRow(keys, application)));
}

/** Encrypts and creates an application. */
export async function createApplication(
  session: Session,
  keys: ApplicationKeys,
  content: ApplicationContent,
): Promise<ApplicationRow> {
  const id = crypto.randomUUID();
  const { ciphertext, iv } = await encryptApplication(keys, id, session.dekVersion, content);
  const body: CreateApplicationRequest = {
    id,
    keyVersion: session.dekVersion,
    ciphertext: toB64(ciphertext),
    iv: toB64(iv),
    urlIndex: content.url === undefined ? null : toB64(await computeUrlIndex(keys, content.url)),
  };
  const application = await post<Application>('/applications', body);
  return { application, content };
}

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
