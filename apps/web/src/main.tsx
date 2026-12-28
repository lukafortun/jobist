import '@fontsource-variable/inter';
import '@fontsource/roboto-mono/400.css';
// Base styles first: the components' own CSS, imported below, must come after them to override them.
import './styles/theme.css';
import './styles/forms.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { I18nProvider } from './i18n';
import { Landing } from './Landing';
import { pageAt } from './lib/routes';
import { NotFound } from './NotFound';
import { Privacy } from './Privacy';

const root = document.getElementById('root');
if (!root) throw new Error('#root not found');

const PAGES = { landing: <Landing />, privacy: <Privacy />, vault: <App />, 'not-found': <NotFound /> };

createRoot(root).render(
  <StrictMode>
    <I18nProvider>{PAGES[pageAt(window.location.pathname)]}</I18nProvider>
  </StrictMode>,
);
