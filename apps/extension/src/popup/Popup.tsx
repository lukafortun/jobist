import { useCallback, useEffect, useState } from 'react';
import { useI18n } from '../i18n';
import { takeQuickSave } from '../lib/quick-save';
import { LanguageSelect } from './components/LanguageSelect';
import { ThemeToggle } from './components/ThemeToggle';
import { resolveScreen, type Screen } from './screen';
import { ConnectScreen } from './screens/ConnectScreen';
import { LoginScreen } from './screens/LoginScreen';
import { UnlockScreen } from './screens/UnlockScreen';
import { VaultScreen } from './screens/VaultScreen';

/** The popup: one screen per state of the vault (screen.ts), refreshed after every action. */
export function Popup() {
  const { t } = useI18n();
  const [screen, setScreen] = useState<Screen>({ name: 'loading' });

  // Opened by the shortcut that saves: kept until the vault is unlocked, if it has to be.
  const [quickSave, setQuickSave] = useState(false);

  const refresh = useCallback(async () => {
    setScreen(await resolveScreen());
  }, []);

  useEffect(() => {
    void takeQuickSave().then((asked) => {
      if (asked) setQuickSave(true);
    });
    void resolveScreen().then(setScreen);
  }, []);

  return (
    <div className="popup">
      <header className="popup-header">
        <img src="/icon.svg" alt="" width={24} height={24} />
        <span>Jobist</span>
        <ThemeToggle />
        <LanguageSelect />
      </header>
      {screen.name === 'loading' && <p className="muted">{t('common.loading')}</p>}
      {screen.name === 'connect' && <ConnectScreen onDone={refresh} />}
      {screen.name === 'login' && <LoginScreen serverUrl={screen.serverUrl} onDone={refresh} />}
      {screen.name === 'unlock' && <UnlockScreen device={screen.device} onDone={refresh} />}
      {screen.name === 'vault' && <VaultScreen device={screen.device} quickSave={quickSave} onChange={refresh} />}
    </div>
  );
}
