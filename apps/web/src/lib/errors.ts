import type { I18n } from '../i18n';
import { ApiError } from './api';
import { WrongPasswordError, WrongRecoveryKeyError } from './auth';

/** A message for the user, in their language, for an error thrown by the API client or the crypto. */
export const describeError = (t: I18n['t'], error: unknown): string => {
  if (error instanceof WrongPasswordError) return t('errors.wrongPassword');
  if (error instanceof WrongRecoveryKeyError) return t('errors.wrongRecoveryKey');
  if (error instanceof ApiError) {
    switch (error.code) {
      case 'invalid_credentials':
        return t('errors.invalidCredentials');
      case 'account_exists':
        return t('errors.accountExists');
      case 'registration_closed':
        return t('errors.registrationClosed');
      case 'too_many_requests':
        return t('errors.tooManyRequests');
      case 'invalid_verification_token':
        return t('errors.invalidVerificationToken');
      case 'revision_conflict':
        return t('errors.revisionConflict');
      case 'not_found':
        return t('errors.notFound');
    }
    if (error.status === 400) return t('errors.invalidData');
    return t('errors.server', { status: error.status, code: error.code });
  }
  if (error instanceof TypeError) return t('errors.unreachable');
  if (error instanceof Error && error.message === 'invalid_content') return t('errors.invalidContent');
  if (error instanceof Error && error.message === 'content_too_large') return t('errors.contentTooLarge');
  return t('errors.unexpected');
};
