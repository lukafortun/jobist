/** Background script: listens to the shortcuts, and to the site's theme. The browser starts it when needed, and stops it after. */
import { ext } from './lib/ext';
import { QUICK_SAVE_COMMAND, requestQuickSave } from './lib/quick-save';
import { getServerUrl } from './lib/storage';
import { followSiteTheme, watchSite } from './lib/theme';
import { originPattern } from './lib/vault';

ext.commands.onCommand.addListener((command) => {
  if (command === QUICK_SAVE_COMMAND) requestQuickSave();
});

ext.runtime.onMessage.addListener((message: unknown, sender) => {
  void followSiteTheme(message, sender.url);
});

// Installed or updated: an update forgets the script that runs on the site.
ext.runtime.onInstalled.addListener(() => {
  void getServerUrl().then(async (serverUrl) => {
    if (serverUrl !== null) await watchSite(originPattern(serverUrl));
  });
});
