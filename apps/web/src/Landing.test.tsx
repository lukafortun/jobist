import { fireEvent, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { LOCALE_STORAGE_KEY } from './i18n/config';
import { Landing } from './Landing';
import { isVaultPath, VAULT_PATH } from './lib/routes';
import { renderWithI18n } from './test-utils';

describe('Landing', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('leads to the vault', () => {
    renderWithI18n(<Landing />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Track your job search');
    const links = screen.getAllByRole('link', { name: 'Open vault' });
    expect(links).toHaveLength(2);
    links.forEach((link) => {
      expect(link).toHaveAttribute('href', VAULT_PATH);
    });
  });

  it('is translated', () => {
    renderWithI18n(<Landing />, 'fr');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Suivez votre recherche d’emploi');
    expect(screen.getAllByRole('link', { name: 'Ouvrir le coffre' })).toHaveLength(2);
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

  it('points the extension links to its description until it is published', () => {
    renderWithI18n(<Landing />);
    expect(screen.getByRole('link', { name: 'Get the extension' })).toHaveAttribute('href', '#extension');
    expect(document.getElementById('extension')).toHaveTextContent('From any site');
  });

  it('shows the self-hosting commands', () => {
    renderWithI18n(<Landing />);
    expect(screen.getByText('$ docker compose up -d')).toBeInTheDocument();
  });
});

describe('isVaultPath', () => {
  it('sends the vault and verification links to the app, everything else to the landing page', () => {
    expect(isVaultPath('/app')).toBe(true);
    expect(isVaultPath('/app/saved')).toBe(true);
    expect(isVaultPath('/verify')).toBe(true);
    expect(isVaultPath('/')).toBe(false);
    expect(isVaultPath('/application')).toBe(false);
    expect(isVaultPath('/anything')).toBe(false);
  });
});
