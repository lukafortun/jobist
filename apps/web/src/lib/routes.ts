/** Where the vault lives. The landing page is at `/`. */
export const VAULT_PATH = '/app';

/** Paths handled by the vault app: the vault itself, and email verification links (`/verify#token=…`). */
export const isVaultPath = (pathname: string) => pathname === VAULT_PATH || pathname === '/verify';
