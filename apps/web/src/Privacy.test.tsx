import { screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Landing } from './Landing';
import { PRIVACY_PATH } from './lib/routes';
import { Privacy } from './Privacy';
import { renderWithI18n } from './test-utils';

const serverConfig = (config: object) => {
  vi.spyOn(globalThis, 'fetch').mockResolvedValue(
    new Response(JSON.stringify(config), { status: 200, headers: { 'content-type': 'application/json' } }),
  );
};

describe('Privacy', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('says what the server can and cannot read, and who to write to', async () => {
    serverConfig({ version: '1.0.0', emailVerification: true, contactEmail: 'privacy@example.org' });
    renderWithI18n(<Privacy />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Privacy policy');
    expect(screen.getByRole('heading', { name: 'What the server can read' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'What the server cannot read' })).toBeInTheDocument();
    expect(await screen.findByRole('link', { name: 'privacy@example.org' })).toHaveAttribute(
      'href',
      'mailto:privacy@example.org',
    );
  });

  it('points to the operator when the server gives no address', async () => {
    serverConfig({ version: '1.0.0', emailVerification: true, contactEmail: null });
    renderWithI18n(<Privacy />);
    expect(await screen.findByText(/the operator of this server/)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /@/ })).toBeNull();
  });

  it('is translated', () => {
    renderWithI18n(<Privacy />, 'fr');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Politique de confidentialité');
  });

  it('is linked from the landing page', () => {
    renderWithI18n(<Landing />);
    expect(screen.getByRole('link', { name: 'Privacy' })).toHaveAttribute('href', PRIVACY_PATH);
  });
});
