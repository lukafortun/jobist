/** Background script: only listens to the shortcuts. The browser starts it when one is pressed, and stops it after. */
import { ext } from './lib/ext';
import { QUICK_SAVE_COMMAND, requestQuickSave } from './lib/quick-save';

ext.commands.onCommand.addListener((command) => {
  if (command === QUICK_SAVE_COMMAND) requestQuickSave();
});
