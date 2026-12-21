import { ApiError } from '@jobist/client';
import type { I18n } from '../i18n';
import { VaultError } from '../lib/vault';

/** A message for the user, in their language, for an error of the vault, the API or the network. */
export const describeError = (t: I18n['t'], error: unknown): string => {
  if (error instanceof VaultError) return t(`errors.vault.${error.code}`);
  if (error instanceof ApiError) {
    if (error.code === 'invalid_credentials') return t('errors.invalidCredentials');
    if (error.code === 'too_many_requests') return t('errors.tooManyRequests');
    if (error.code === 'revision_conflict') return t('errors.revisionConflict');
    return t('errors.server', { status: error.status, code: error.code });
  }
  if (error instanceof TypeError) return t('errors.unreachable');
  if (error instanceof Error && error.message === 'content_too_large') return t('errors.contentTooLarge');
  // Shown as is: during the alpha, an unexpected error is more useful with its message.
  return error instanceof Error && error.message
    ? t('errors.unexpectedDetail', { message: error.message })
    : t('errors.unexpected');
};
