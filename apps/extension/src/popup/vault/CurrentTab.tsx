import { useI18n } from '../../i18n';
import { SavedList } from './SavedList';
import { SaveForm } from './SaveForm';
import { useCurrentTab } from './useCurrentTab';

/** The current page: whether it is already in the vault, and a form to save it, filled from the page. */
export function CurrentTab({ quickSave }: { quickSave: boolean }) {
  const { t } = useI18n();
  const { tab, saved, posting, refreshSaved } = useCurrentTab();

  if (!tab) return <p className="muted">{t('vault.noPosting')}</p>;

  return (
    <section className="card stack">
      <p className="tab-title" title={tab.url}>
        {tab.title || new URL(tab.url).host}
      </p>
      {saved !== null && saved.length > 0 && <SavedList saved={saved} />}
      {saved === null || posting === null ? (
        <p className="muted">{t('vault.reading')}</p>
      ) : (
        <SaveForm
          url={tab.url}
          posting={posting}
          again={saved.length > 0}
          quickSave={quickSave}
          onSaved={() => refreshSaved(tab.url)}
        />
      )}
    </section>
  );
}
