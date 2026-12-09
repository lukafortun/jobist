import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Landing } from './Landing';
import { isVaultPath, VAULT_PATH } from './lib/routes';

describe('Landing', () => {
  it('leads to the vault', () => {
    render(<Landing />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Suivez votre recherche d’emploi');
    const links = screen.getAllByRole('link', { name: 'Ouvrir le coffre' });
    expect(links).toHaveLength(2);
    links.forEach((link) => {
      expect(link).toHaveAttribute('href', VAULT_PATH);
    });
  });

  it('points the extension links to its description until it is published', () => {
    render(<Landing />);
    expect(screen.getByRole('link', { name: 'Obtenir l’extension' })).toHaveAttribute('href', '#extension');
    expect(document.getElementById('extension')).toHaveTextContent("Depuis n'importe quel site");
  });

  it('shows the self-hosting commands', () => {
    render(<Landing />);
    expect(screen.getByText('$ docker compose up -d')).toBeInTheDocument();
  });
});

describe('isVaultPath', () => {
  it('sends the vault and verification links to the app, everything else to the landing page', () => {
    expect(isVaultPath('/app')).toBe(true);
    expect(isVaultPath('/verify')).toBe(true);
    expect(isVaultPath('/')).toBe(false);
    expect(isVaultPath('/anything')).toBe(false);
  });
});
