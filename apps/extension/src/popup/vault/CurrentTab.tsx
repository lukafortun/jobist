import { useState } from 'react';
import { useI18n } from '../../i18n';
import { SavedList } from './SavedList';
import { SaveForm } from './SaveForm';
import { useCurrentTab } from './useCurrentTab';

/**
 * The current page: a form to save it, filled from the page; or, if it is already in the vault, its status and notes to update.
 * Saving it a second time (applying again a year later…) is still possible, but has to be asked for.
 */
export function CurrentTab({ quickSave }: { quickSave: boolean }) {
  const { t } = useI18n();
  const { tab, saved, posting, refreshSaved, replaceSaved } = useCurrentTab();
  /** Keeps the form on a page already saved: the user asked for it, or just saved with it (it then says so). */
  const [keepForm, setKeepForm] = useState(false);

  if (!tab) return <p className="muted">{t('vault.noPosting')}</p>;

  const alreadySaved = saved !== null && saved.length > 0;
  return (
    <section className="card stack">
      <p className="tab-title" title={tab.url}>
        {tab.title || new URL(tab.url).host}
      </p>
      {alreadySaved && <SavedList saved={saved} onUpdated={replaceSaved} />}
      {alreadySaved && !keepForm ? (
        <button
          type="button"
          className="link-button"
          onClick={() => {
            setKeepForm(true);
          }}
        >
          {t('vault.saveAnother')}
        </button>
      ) : saved === null || posting === null ? (
        <p className="muted">{t('vault.reading')}</p>
      ) : (
        <SaveForm
          url={tab.url}
          posting={posting}
          again={alreadySaved}
          quickSave={quickSave}
          onSaved={() => {
            setKeepForm(true);
            return refreshSaved(tab.url);
          }}
        />
      )}
    </section>
  );
}
