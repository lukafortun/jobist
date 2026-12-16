/** Where the vault lives. The landing page is at `/`. */
export const VAULT_PATH = '/app';

/**
 * Paths handled by the vault app: the vault and its sections (`/app/saved`…), and email verification links
 * (`/verify#token=…`). Everything else is the landing page.
 */
export const isVaultPath = (pathname: string) =>
  pathname === VAULT_PATH || pathname.startsWith(`${VAULT_PATH}/`) || pathname === '/verify';

/** The privacy policy (Privacy.tsx), linked from the site and the extension stores. */
export const PRIVACY_PATH = '/privacy';
