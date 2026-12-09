import '@fontsource-variable/inter';
import '@fontsource/roboto-mono/400.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { I18nProvider } from './i18n';
import { Landing } from './Landing';
import { isVaultPath } from './lib/routes';
import './styles/theme.css';

const root = document.getElementById('root');
if (!root) throw new Error('#root not found');

createRoot(root).render(
  <StrictMode>
    <I18nProvider>{isVaultPath(window.location.pathname) ? <App /> : <Landing />}</I18nProvider>
  </StrictMode>,
);
