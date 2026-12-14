import type { ApplicationContent } from '@jobist/shared';
import { useCallback, useEffect, useState } from 'react';
import { ext } from '../../lib/ext';
import { findByUrl } from '../../lib/vault';
import { postingUrl, type Posting } from '../../sites';
import { readPosting } from '../../sites/read-page';

export interface Tab {
  /** Address of the posting (see postingUrl), which may differ from the page's. */
  url: string;
  title: string;
}

/**
 * The current tab (readable thanks to activeTab: the user opened the popup), if it is a web page: the applications
 * already saved for its URL, and what the site parsers read from it. Both are `null` while loading. `refreshSaved`
 * checks again, after saving.
 */
export const useCurrentTab = () => {
  const [tab, setTab] = useState<Tab | null>(null);
  const [saved, setSaved] = useState<ApplicationContent[] | null>(null);
  const [posting, setPosting] = useState<Posting | null>(null);

  const refreshSaved = useCallback(async (url: string) => {
    try {
      setSaved(await findByUrl(url));
    } catch {
      setSaved([]);
    }
  }, []);

  useEffect(() => {
    void (async () => {
      const [current] = await ext.tabs.query({ active: true, currentWindow: true });
      if (current?.id === undefined || !current.url || !/^https?:/.test(current.url)) return;
      const url = postingUrl(current.url);
      setTab({ url, title: current.title ?? '' });
      await Promise.all([refreshSaved(url), readPosting(current.id, current.url).then(setPosting)]);
    })();
  }, [refreshSaved]);

  return { tab, saved, posting, refreshSaved };
};
