/**
 * Makes the browser's Back (the button or gesture of a phone) close the open dialog instead of leaving the page.
 *
 * Opening a dialog adds an entry to the history, at the same address; Back removes it, which closes the dialog. A
 * dialog opened from another one (details → edit) is one level deeper, so Back returns to the first. Closing a dialog
 * any other way removes its entry too. The level is kept in the history's own state: it is right after a reload or a
 * Forward as well.
 */
interface OpenDialog {
  /** 1, or 2 when it replaced another dialog that Back must return to. */
  level: number;
  onBack: () => void;
}

const open: OpenDialog[] = [];
/** Waiting for an entry we remove ourselves: that popstate is not the user's. */
let leaving = false;

const currentLevel = () => (history.state as { dialog?: number } | null)?.dialog ?? 0;
const neededLevel = () => open.at(-1)?.level ?? 0;

/** Adds the entries missing for the dialog on top. One by one, so that each level has its own. */
const addEntries = () => {
  for (let level = currentLevel() + 1; level <= neededLevel(); level += 1) history.pushState({ dialog: level }, '');
};

/** Removes the entries of dialogs that are closed. */
const removeEntries = () => {
  const extra = currentLevel() - neededLevel();
  if (extra <= 0 || leaving) return;
  leaving = true;
  history.go(-extra);
};

const onPopState = () => {
  if (leaving) {
    // A dialog may have opened in the meantime.
    leaving = false;
    addEntries();
    return;
  }
  const top = open.at(-1);
  if (top && currentLevel() < top.level) {
    top.onBack();
    // Still open once React is done (it was busy saving): it needs its entry back.
    setTimeout(addEntries);
  } else {
    // Forward, to the entry of a dialog closed since.
    removeEntries();
  }
};

/** Registers a dialog that opens; returns what to call when it closes. */
export const openDialog = (dialog: OpenDialog): (() => void) => {
  // Kept once added (adding it again does nothing): also needed after the last dialog closed, see onPopState.
  window.addEventListener('popstate', onPopState);
  open.push(dialog);
  if (!leaving) addEntries();
  return () => {
    open.splice(open.indexOf(dialog), 1);
    // Later: when a dialog replaces another, the new one opens right after this.
    queueMicrotask(removeEntries);
  };
};
