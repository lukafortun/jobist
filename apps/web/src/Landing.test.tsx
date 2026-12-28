import { fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LOCALE_STORAGE_KEY } from './i18n/config';
import { Landing } from './Landing';
import { REGISTER_PATH, VAULT_PATH } from './lib/routes';
import { renderWithI18n } from './test-utils';

const CHROME = 'https://chromewebstore.google.com/detail/jobist/bjehaphkkncoighgfaboganljdpedkig';
const FIREFOX = 'https://addons.mozilla.org/firefox/addon/jobist/';

describe('Landing', () => {
  beforeEach(() => {
    localStorage.clear();
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('leads to the sign-up and login forms', () => {
    renderWithI18n(<Landing />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Track your job search');
    expect(screen.getByRole('link', { name: 'Create an account' })).toHaveAttribute('href', REGISTER_PATH);
    expect(screen.getByRole('link', { name: 'Log in' })).toHaveAttribute('href', VAULT_PATH);
  });

  it('is translated', () => {
    renderWithI18n(<Landing />, 'fr');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Suivez votre recherche d’emploi');
    expect(screen.getByRole('link', { name: 'Créer un compte' })).toBeInTheDocument();
  });

  it('switches language from the footer, and remembers it', () => {
    renderWithI18n(<Landing />);
    fireEvent.click(screen.getByRole('button', { name: 'Language English' }));
    fireEvent.click(screen.getByRole('option', { name: 'Français' }));
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Suivez votre recherche d’emploi');
    expect(screen.getByRole('button', { name: 'Langue Français' })).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(localStorage.getItem(LOCALE_STORAGE_KEY)).toBe('fr');
  });

  it.each([
    ['Chrome/143.0.0.0 Safari/537.36', CHROME],
    ['Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0', CHROME],
    ['Gecko/20100101 Firefox/146.0', FIREFOX],
  ])('offers the extension from the store of the browser (%s)', (userAgent, url) => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(`Mozilla/5.0 (X11; Linux x86_64) ${userAgent}`);
    renderWithI18n(<Landing />);
    expect(screen.getByRole('link', { name: 'Get the extension' })).toHaveAttribute('href', url);
  });

  it('links to both stores, whatever the browser, from the section the menu leads to', () => {
    renderWithI18n(<Landing />);
    expect(screen.getByRole('link', { name: 'Extension' })).toHaveAttribute('href', '#extension');
    const section = within(document.getElementById('extension')!);
    expect(section.getByRole('link', { name: 'Chrome Web Store' })).toHaveAttribute('href', CHROME);
    expect(section.getByRole('link', { name: 'Firefox Add-ons' })).toHaveAttribute('href', FIREFOX);
  });

  it('shows the self-hosting commands', () => {
    renderWithI18n(<Landing />);
    expect(screen.getByText(/^# fill in POSTGRES_PASSWORD/)).toBeInTheDocument();
    expect(screen.getByText('$ docker compose up -d')).toBeInTheDocument();
  });
});
