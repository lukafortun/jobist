/**
 * In-memory fake of the extension APIs the extension uses (storage, permissions, tabs…), installed once as the `chrome`
 * global by test-setup.ts (lib/ext.ts reads it when imported), and emptied before every test. Tests reach its state
 * through `fakeChromeState()` to inspect or change it.
 */
const area = (data: () => Map<string, unknown>) => ({
  get: (key: string) => Promise.resolve(data().has(key) ? { [key]: structuredClone(data().get(key)) } : {}),
  set: (items: Record<string, unknown>) => {
    for (const [key, value] of Object.entries(items)) data().set(key, structuredClone(value));
    return Promise.resolve();
  },
  remove: (key: string) => {
    data().delete(key);
    return Promise.resolve();
  },
});

export interface FakeChromeState {
  local: Map<string, unknown>;
  session: Map<string, unknown>;
  /** Answer of permissions.request. */
  grant: boolean;
  requestedOrigins: string[];
  /** Origins granted so far. */
  granted: string[];
  tab: { id?: number; url?: string; title?: string } | null;
  /** HTML that scripting.executeScript reads from the tab; null: the page may not be read. */
  html: string | null;
  /** Scripts registered to run on sites. */
  contentScripts: { id: string; matches?: string[]; js?: string[] }[];
  /** Times action.openPopup was called. */
  popupsOpened: number;
}

const emptyState = (): FakeChromeState => ({
  local: new Map(),
  session: new Map(),
  grant: true,
  requestedOrigins: [],
  granted: [],
  tab: null,
  html: null,
  contentScripts: [],
  popupsOpened: 0,
});

let state = emptyState();

export const fakeChromeState = () => state;

/** Empties the fake: no stored data, access granted, no tab. */
export const resetFakeChrome = () => {
  state = emptyState();
};

export const fakeChrome = {
  storage: { local: area(() => state.local), session: area(() => state.session) },
  permissions: {
    request: ({ origins }: { origins: string[] }) => {
      state.requestedOrigins.push(...origins);
      if (state.grant) state.granted.push(...origins);
      return Promise.resolve(state.grant);
    },
    contains: ({ origins }: { origins: string[] }) => Promise.resolve(origins.every((o) => state.granted.includes(o))),
  },
  tabs: { query: () => Promise.resolve(state.tab ? [{ id: 1, ...state.tab }] : []) },
  action: {
    openPopup: () => {
      state.popupsOpened += 1;
      return Promise.resolve();
    },
  },
  scripting: {
    executeScript: () =>
      state.html === null ? Promise.reject(new Error('Cannot access this page')) : Promise.resolve([{ result: state.html }]),
    registerContentScripts: (scripts: FakeChromeState['contentScripts']) => {
      state.contentScripts.push(...scripts);
      return Promise.resolve();
    },
    // Like the browsers, fails when there is none with this id.
    unregisterContentScripts: ({ ids }: { ids: string[] }) => {
      const kept = state.contentScripts.filter(({ id }) => !ids.includes(id));
      if (kept.length === state.contentScripts.length) return Promise.reject(new Error('Nonexistent script ID'));
      state.contentScripts = kept;
      return Promise.resolve();
    },
  },
};
