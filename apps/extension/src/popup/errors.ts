import { ApiError } from '@jobist/client';
import { VaultError } from '../lib/vault';

const VAULT_MESSAGES: Record<VaultError['code'], string> = {
  invalid_server_url: 'Enter the address of your Jobist server, e.g. jobist.example.com (HTTPS).',
  permission_denied: 'The extension needs access to your server to reach it.',
  not_a_jobist_server: 'No Jobist server answers at this address.',
  server_unreachable:
    'Nothing answers at this address. Check it, and whether it starts with http:// or https:// (a local stack usually is http://localhost:8080).',
  not_connected: 'Choose your Jobist server first.',
  not_logged_in: 'Log in first.',
  locked: 'The vault is locked.',
  wrong_password: 'Incorrect password.',
  logged_out: 'This browser was logged out. Log in again.',
};

/** A message for the user, for an error of the vault, the API or the network. */
export const describeError = (error: unknown): string => {
  if (error instanceof VaultError) return VAULT_MESSAGES[error.code];
  if (error instanceof ApiError) {
    if (error.code === 'invalid_credentials') return 'Incorrect email or password.';
    if (error.code === 'too_many_requests') return 'Too many attempts. Wait a minute and try again.';
    return `Server error (${String(error.status)} ${error.code}).`;
  }
  if (error instanceof TypeError) return 'Server unreachable.';
  // Shown as is: during the alpha, an unexpected error is more useful with its message.
  return error instanceof Error && error.message ? `Unexpected error: ${error.message}` : 'Unexpected error.';
};
