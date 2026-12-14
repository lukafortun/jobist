import { ext } from './ext';

/**
 * The "save this posting" shortcut. Only the popup can read and save a posting (a service worker has no DOM to parse
 * the page with), so the background script leaves a request in memory and opens the popup, which takes it.
 */

/** Name of the shortcut in the manifest. */
export const QUICK_SAVE_COMMAND = 'save-posting';

/** A request older than this is ignored: its popup did not open, and the next one was opened for something else. */
const REQUEST_TTL_MS = 5_000;

/** Asks the popup for a quick save, then opens it. Not async: Firefox only opens it directly within the shortcut. */
export const requestQuickSave = (now = Date.now()): void => {
  void ext.storage.session.set({ quickSave: now });
  ext.action.openPopup().catch(() => ext.storage.session.remove('quickSave'));
};

/** Whether the popup was opened for a quick save. Only says so once. */
export const takeQuickSave = async (now = Date.now()): Promise<boolean> => {
  const { quickSave } = await ext.storage.session.get('quickSave');
  if (typeof quickSave !== 'number') return false;
  await ext.storage.session.remove('quickSave');
  return now - quickSave <= REQUEST_TTL_MS;
};
