/** Where the vault lives. The landing page is at `/`. */
export const VAULT_PATH = '/app';

/** Opens the vault app on its sign-up form. */
export const REGISTER_PATH = '/register';

/** Where a new password is chosen with the recovery key. */
export const RECOVER_PATH = '/recover';

/**
 * Paths handled by the vault app: the vault and its sections (`/app/saved`…), and the links sent by email, to
 * verify an address (`/verify#token=…`) or recover an account (`/recover#email=…`), and the sign-up form.
 */
export const isVaultPath = (pathname: string) =>
  [VAULT_PATH, REGISTER_PATH, '/verify', RECOVER_PATH].includes(pathname) || pathname.startsWith(`${VAULT_PATH}/`);

/** The privacy policy (Privacy.tsx), linked from the site and the extension stores. */
export const PRIVACY_PATH = '/privacy';

/**
 * The page at an address. nginx answers 404 to the same addresses as this: a new page must be added to nginx.conf too
 * (routes.test.ts checks it).
 */
export const pageAt = (pathname: string): 'landing' | 'privacy' | 'vault' | 'not-found' => {
  if (pathname === '/') return 'landing';
  if (pathname === PRIVACY_PATH) return 'privacy';
  return isVaultPath(pathname) ? 'vault' : 'not-found';
};
