/**
 * Encrypted applications, bound to the web app's API (session cookie). The logic is shared with the browser extension:
 * see @jobist/client.
 */
import * as client from '@jobist/client';
import type { ApplicationKeys } from '@jobist/crypto';
import type { ApplicationContent } from '@jobist/shared';
import type { ApplicationRow, Session } from '@jobist/client';
import { api } from './api';

export { canEdit, editedContent, findDuplicates, type ApplicationRow, type ContentChanges } from '@jobist/client';

export const loadApplications = (keys: ApplicationKeys) => client.loadApplications(api, keys);
export const createApplication = (session: Session, keys: ApplicationKeys, content: ApplicationContent) =>
  client.createApplication(api, session, keys, content);
export const updateApplication = (session: Session, keys: ApplicationKeys, row: ApplicationRow, content: ApplicationContent) =>
  client.updateApplication(api, session, keys, row, content);
export const deleteApplication = (id: string) => client.deleteApplication(api, id);
