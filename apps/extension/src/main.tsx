import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { I18nProvider } from './i18n';
import { applyTheme, getTheme } from './lib/theme';
import { Popup } from './popup/Popup';
import './popup.css';

const root = document.getElementById('root');
if (!root) throw new Error('#root not found');

// Before anything shows, so the popup does not flash in the other theme.
applyTheme(await getTheme());

createRoot(root).render(
  <StrictMode>
    <I18nProvider>
      <Popup />
    </I18nProvider>
  </StrictMode>,
);
