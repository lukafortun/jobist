/**
 * The extension APIs of the current browser: `browser` on Firefox, `chrome` on Chromium. In Manifest V3 both return
 * promises, so the `chrome` typings describe either.
 */
export const ext: typeof chrome = (globalThis as { browser?: typeof chrome }).browser ?? chrome;

/** Which browser runs the extension, to name its device on the server ("Jobist for Firefox"). */
export const browserName = (): string => {
  const agent = navigator.userAgent;
  if (agent.includes('Firefox/')) return 'Firefox';
  if (agent.includes('Edg/')) return 'Edge';
  if (agent.includes('OPR/')) return 'Opera';
  return 'Chrome';
};
