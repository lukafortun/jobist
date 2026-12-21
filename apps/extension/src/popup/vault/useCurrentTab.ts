import type { DecryptedRow } from '@jobist/client';
import { postingUrl, type Posting } from '@jobist/sites';
import { useCallback, useEffect, useState } from 'react';
import { ext } from '../../lib/ext';
import { readPosting } from '../../lib/read-page';
import { loadSites } from '../../lib/sites';
import { findByUrl } from '../../lib/vault';

export interface Tab {
  /** Address of the posting (see postingUrl), which may differ from the page's. */
  url: string;
  title: string;
}

/**
 * The current tab (readable thanks to activeTab: the user opened the popup), if it is a web page: the applications
 * already saved for its URL, and what was read from it. Both are `null` while loading. `refreshSaved`
 * checks again, after saving; `replaceSaved` takes the new version of one, after an update.
 */
export const useCurrentTab = () => {
  const [tab, setTab] = useState<Tab | null>(null);
  const [saved, setSaved] = useState<DecryptedRow[] | null>(null);
  const [posting, setPosting] = useState<Posting | null>(null);

  const refreshSaved = useCallback(async (url: string) => {
    try {
      setSaved(await findByUrl(url));
    } catch {
      setSaved([]);
    }
  }, []);

  const replaceSaved = useCallback((row: DecryptedRow) => {
    setSaved((rows) => rows?.map((other) => (other.application.id === row.application.id ? row : other)) ?? null);
  }, []);

  useEffect(() => {
    void (async () => {
      const [current] = await ext.tabs.query({ active: true, currentWindow: true });
      if (current?.id === undefined || !current.url || !/^https?:/.test(current.url)) return;
      const title = current.title ?? '';
      setTab({ url: current.url, title });
      const sites = await loadSites();
      const url = postingUrl(current.url, sites);
      setTab({ url, title });
      await Promise.all([refreshSaved(url), readPosting(current.id, current.url, sites).then(setPosting)]);
    })();
  }, [refreshSaved]);

  return { tab, saved, posting, refreshSaved, replaceSaved };
};
