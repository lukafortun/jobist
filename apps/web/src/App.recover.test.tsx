import { fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { fetchMe, forgotPassword, recover, WrongRecoveryKeyError } from './lib/auth';
import { restoreSession, saveSession } from './lib/vault';
import { renderWithI18n } from './test-utils';

// Deriving keys needs crypto.subtle, which jsdom lacks: the requests are tested in @jobist/client.
vi.mock('./lib/auth', async (original) => ({
  ...(await original<object>()),
  fetchMe: vi.fn(),
  forgotPassword: vi.fn(),
  recover: vi.fn(),
}));

const KEY = Array(16).fill('ab12').join('-');
const visit = (path: string) => {
  window.history.pushState(null, '', path);
};
const fill = (label: string, value: string) => {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
};
const click = (name: string) => {
  fireEvent.click(screen.getByRole('button', { name }));
};

beforeEach(() => {
  vi.clearAllMocks();
  sessionStorage.clear();
  vi.mocked(fetchMe).mockRejectedValue(new Error('unauthenticated'));
});
afterEach(() => {
  visit('/');
});

describe('forgotten password', () => {
  it('asks for an email, without saying whether the account exists', async () => {
    vi.mocked(forgotPassword).mockResolvedValue({ emailEnabled: true });
    renderWithI18n(<App />, 'fr');
    await screen.findByRole('heading', { name: 'Connexion' });
    fill('E-mail', 'ada@example.com');
    click('Mot de passe oublié ?');
    expect(screen.getByLabelText('E-mail')).toHaveValue('ada@example.com');
    click('Envoyer l’e-mail');

    expect(await screen.findByRole('status')).toHaveTextContent('Si ada@example.com a un compte');
    expect(forgotPassword).toHaveBeenCalledWith('ada@example.com', 'fr');
    click('Retour à la connexion');
    expect(screen.getByRole('heading', { name: 'Connexion' })).toBeInTheDocument();
  });

  it('goes straight to the recovery key on a server without email', async () => {
    vi.mocked(forgotPassword).mockResolvedValue({ emailEnabled: false });
    renderWithI18n(<App />);
    await screen.findByRole('heading', { name: 'Log in' });
    fill('Email', 'ada@example.com');
    click('Forgot your password?');
    click('Send the email');
    expect(await screen.findByLabelText('Recovery key')).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toHaveValue('ada@example.com');
  });
});

describe('recovery link', () => {
  const open = async () => {
    visit('/recover#email=ada%2Bjobs%40example.com');
    renderWithI18n(<App />);
    expect(await screen.findByLabelText('Email')).toHaveValue('ada+jobs@example.com');
  };
  const fillPasswords = () => {
    fill('New password', 'Correct horse 42!');
    fill('Confirm password', 'Correct horse 42!');
  };

  it('changes the password, then shows the new recovery key until it is saved', async () => {
    // Another account, or the same one, still unlocked in this tab.
    saveSession({ userId: 'u', email: 'ada+jobs@example.com', dekVersion: 1, dek: new Uint8Array(32) });
    vi.mocked(recover).mockResolvedValue({ recoveryKey: 'new-key' });
    await open();
    fill('Recovery key', ` ${KEY.toUpperCase()}\n`);
    fillPasswords();
    click('Change the password');

    expect(await screen.findByText('new-key')).toBeInTheDocument();
    expect(vi.mocked(recover).mock.lastCall![1]).toHaveLength(32);
    expect(await restoreSession()).toBeNull();
    // Locking the tabs re-runs the choice of the screen: the key must stay.
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.getByText('new-key')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled();

    fireEvent.click(screen.getByRole('checkbox'));
    click('Continue');
    expect(screen.getByRole('heading', { name: 'Log in' })).toBeInTheDocument();
    expect(window.location.pathname + window.location.hash).toBe('/app');
  });

  it('explains a malformed key, then a wrong one', async () => {
    vi.mocked(recover).mockRejectedValue(new WrongRecoveryKeyError());
    await open();
    fill('Recovery key', 'ab12');
    fillPasswords();
    click('Change the password');
    expect(screen.getByText(/has 64 characters/)).toBeInTheDocument();
    expect(screen.getByLabelText('Recovery key')).toHaveFocus();
    expect(recover).not.toHaveBeenCalled();

    fill('Recovery key', KEY);
    click('Change the password');
    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('not the one of this account');
    });
  });
});
