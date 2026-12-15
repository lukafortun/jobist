import { useId } from 'react';
import { useI18n } from '../i18n';
import { LanguageSelect } from '../LanguageSelect';

/** Settings. The account and the language are also in the sidebar, but not on small screens: the bar has no room. */
export function SettingsPage({ email, onLock, onLogOut }: { email: string; onLock: () => void; onLogOut: () => void }) {
  const { t } = useI18n();
  const id = useId();
  return (
    <>
      <h1 className="vault-title">{t('vault.nav.settings')}</h1>
      <section className="settings-card" aria-labelledby={`${id}-account`}>
        <h2 id={`${id}-account`}>{t('settings.account')}</h2>
        <p className="settings-email">{email}</p>
        <p>{t('vault.status.text')}</p>
        <div className="settings-actions">
          <button type="button" className="btn" onClick={onLock}>
            {t('vault.lock')}
          </button>
          <button type="button" className="btn btn-secondary" onClick={onLogOut}>
            {t('vault.logOut')}
          </button>
        </div>
      </section>
      <section className="settings-card settings-row" aria-labelledby={`${id}-language`}>
        <h2 id={`${id}-language`}>{t('common.language')}</h2>
        <LanguageSelect />
      </section>
    </>
  );
}
