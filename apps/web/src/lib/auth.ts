/**
 * Registration and login, bound to the web app's API (session cookie). The flows themselves are shared with the
 * browser extension: see @jobist/client.
 */
import * as client from '@jobist/client';
import type { Me, Session } from '@jobist/client';
import { api } from './api';

export {
  formatRecoveryKey,
  parseRecoveryKey,
  unlock,
  WrongPasswordError,
  type Me,
  type RegisterResult,
  type Session,
} from '@jobist/client';

export const register = (email: string, password: string, locale: string) => client.register(api, email, password, locale);
export const verifyEmail = (token: string) => client.verifyEmail(api, token);
export const fetchMe = (): Promise<Me> => client.fetchMe(api);
export const login = (email: string, password: string) => client.login(api, email, password);
export const deleteAccount = (email: string, password: string) => client.deleteAccount(api, email, password);
export const logout = (session?: Session) => client.logout(api, session);
