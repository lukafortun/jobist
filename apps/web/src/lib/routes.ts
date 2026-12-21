/** Where the vault lives. The landing page is at `/`. */
export const VAULT_PATH = '/app';

/** Where a new password is chosen with the recovery key. */
export const RECOVER_PATH = '/recover';

/**
 * Paths handled by the vault app: the vault and its sections (`/app/saved`…), and the links sent by email, to
 * verify an address (`/verify#token=…`) or recover an account (`/recover#email=…`). Everything else is the landing page.
 */
export const isVaultPath = (pathname: string) =>
  pathname === VAULT_PATH || pathname.startsWith(`${VAULT_PATH}/`) || pathname === '/verify' || pathname === RECOVER_PATH;

/** The privacy policy (Privacy.tsx), linked from the site and the extension stores. */
export const PRIVACY_PATH = '/privacy';
