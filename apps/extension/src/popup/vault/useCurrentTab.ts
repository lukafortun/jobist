import type { ApplicationContent } from '@jobist/shared';
import { useCallback, useEffect, useState } from 'react';
import { ext } from '../../lib/ext';
import { findByUrl } from '../../lib/vault';

export interface Tab {
  url: string;
  title: string;
}

/**
 * The current tab (readable thanks to activeTab: the user opened the popup), if it is a web page, and the applications
 * already saved for its URL (`null` while checking). `refreshSaved` checks again, after saving.
 */
export const useCurrentTab = () => {
  const [tab, setTab] = useState<Tab | null>(null);
  const [saved, setSaved] = useState<ApplicationContent[] | null>(null);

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
      if (!current?.url || !/^https?:/.test(current.url)) return;
      setTab({ url: current.url, title: current.title ?? '' });
      await refreshSaved(current.url);
    })();
  }, [refreshSaved]);

  return { tab, saved, refreshSaved };
};
