import { useState } from 'react';
import { useI18n } from '../../i18n';
import { Icon } from '../components/Icon';
import { SavedList } from './SavedList';
import { SaveForm } from './SaveForm';
import { useCurrentTab } from './useCurrentTab';

/**
 * The current page: a form to save it, filled from the page; or, if it is already in the vault, what is saved, to read or update.
 * Saving it a second time (applying again a year later…) is still possible, but has to be asked for.
 */
export function CurrentTab({ quickSave }: { quickSave: boolean }) {
  const { t } = useI18n();
  const { tab, saved, posting, refreshSaved, replaceSaved } = useCurrentTab();
  /** `again`: the user asked for the form on a page already saved. `saved`: they just saved with it. */
  const [step, setStep] = useState<'start' | 'again' | 'saved'>('start');

  if (!tab) return <p className="muted">{t('vault.noPosting')}</p>;

  const alreadySaved = saved !== null && saved.length > 0;
  // One thing at a time: what is saved, or the form.
  if (alreadySaved && step !== 'again') {
    return (
      <section className="card stack">
        <SavedList saved={saved} justSaved={step === 'saved'} onUpdated={replaceSaved} />
        {step === 'start' && (
          <button
            type="button"
            className="btn-small save-another"
            onClick={() => {
              setStep('again');
            }}
          >
            <Icon name="plus" />
            {t('vault.saveAnother')}
          </button>
        )}
      </section>
    );
  }
  return (
    <section className="card stack">
      <p className="tab-title" title={tab.url}>
        {tab.title || new URL(tab.url).host}
      </p>
      {saved === null || posting === null ? (
        <p className="muted">{t('vault.reading')}</p>
      ) : (
        <SaveForm
          url={tab.url}
          posting={posting}
          again={alreadySaved}
          quickSave={quickSave}
          onSaved={() => {
            setStep('saved');
            return refreshSaved(tab.url);
          }}
        />
      )}
      {alreadySaved && (
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => {
            setStep('start');
          }}
        >
          {t('update.cancel')}
        </button>
      )}
    </section>
  );
}
