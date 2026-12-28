import { fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { saveSession } from './lib/vault';
import { renderWithI18n } from './test-utils';

const me = {
  userId: '6f1c2b8e-1d2a-4c3b-9e4f-5a6b7c8d9e0f',
  email: 'a@example.com',
  isAdmin: true,
  dekVersion: 1,
  wrap: { wrappedKey: 'AAAA', iv: 'AAAA', kdfSalt: 'AAAA', kdfParams: { alg: 'argon2id', m: 1024, t: 1, p: 1 } },
};

/** Answers GET /api/auth/me with the given account (or 401 if none), and GET /api/applications with an empty list. */
const serverSession = (account: typeof me | null) => {
  const handle = (url: string) => {
    if (!account) return new Response(JSON.stringify({ message: 'unauthenticated' }), { status: 401 });
    if (url === '/api/applications') return new Response('[]', { status: 200 });
    return new Response(JSON.stringify(account), { status: 200 });
  };
  vi.stubGlobal('fetch', vi.fn((url: string) => Promise.resolve(handle(url))));
};

beforeEach(() => {
  sessionStorage.clear();
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe('App', () => {
  it('shows the login form without a server session', async () => {
    serverSession(null);
    renderWithI18n(<App />);
    expect(screen.getByRole('link', { name: 'Jobist' })).toHaveAttribute('href', '/');
    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument();
  });

  it('opens on the sign-up form from the landing page, and leaves its address with it', async () => {
    window.history.replaceState(null, '', '/register');
    serverSession(null);
    renderWithI18n(<App />);
    expect(await screen.findByRole('heading', { name: 'Sign up' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Log in' }));
    expect(screen.getByRole('heading', { name: 'Log in' })).toBeInTheDocument();
    expect(window.location.pathname).toBe('/app');
  });

  it('does not offer to sign up to someone logged in', async () => {
    window.history.replaceState(null, '', '/register');
    serverSession(me);
    renderWithI18n(<App />);
    expect(await screen.findByRole('heading', { name: 'Unlock' })).toBeInTheDocument();
    expect(window.location.pathname).toBe('/app');
  });

  it('is translated', async () => {
    serverSession(null);
    renderWithI18n(<App />, 'fr');
    expect(await screen.findByRole('heading', { name: 'Connexion' })).toBeInTheDocument();
    expect(screen.getByLabelText('Mot de passe')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Créer un compte' })).toBeInTheDocument();
  });

  it('asks only for the password when the session is valid but locked', async () => {
    serverSession(me);
    renderWithI18n(<App />);
    expect(await screen.findByRole('heading', { name: 'Unlock' })).toBeInTheDocument();
    expect(screen.getByText(/a@example\.com/)).toBeInTheDocument();
    expect(screen.queryByLabelText('Email')).not.toBeInTheDocument();
  });

  it('restores an unlocked session after a reload', async () => {
    serverSession(me);
    saveSession({ userId: me.userId, email: me.email, dekVersion: 1, dek: new Uint8Array(32) });
    renderWithI18n(<App />);
    expect(await screen.findByRole('heading', { name: 'My applications' })).toBeInTheDocument();
  });

  it('shows the applications of an unlocked session', async () => {
    serverSession(me);
    saveSession({ userId: me.userId, email: me.email, dekVersion: 1, dek: new Uint8Array(32) });
    renderWithI18n(<App />);
    expect(await screen.findByRole('heading', { name: 'My applications' })).toBeInTheDocument();
    expect(screen.getByText('No application tracked yet')).toBeInTheDocument();
    expect(screen.getByText(/Add your first posting/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Add a posting/ })).toBeInTheDocument();
    expect(screen.getByText(me.email)).toBeInTheDocument();
  });

  it('locks: back to the unlock form', async () => {
    serverSession(me);
    saveSession({ userId: me.userId, email: me.email, dekVersion: 1, dek: new Uint8Array(32) });
    renderWithI18n(<App />);
    fireEvent.click(await screen.findByRole('button', { name: 'Lock' }));
    expect(await screen.findByRole('heading', { name: 'Unlock' })).toBeInTheDocument();
    expect(sessionStorage.length).toBe(0);
  });

  it('switches to sign up and rejects mismatched passwords', async () => {
    serverSession(null);
    renderWithI18n(<App />);
    fireEvent.click(await screen.findByRole('button', { name: 'Create an account' }));
    expect(screen.getByRole('heading', { name: 'Sign up', level: 1 })).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'a@example.com' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'Correct horse 42!' } });
    fireEvent.change(screen.getByLabelText('Confirm password'), { target: { value: 'something else!' } });
    fireEvent.submit(screen.getByRole('button', { name: 'Sign up' }));
    expect(screen.getByText('Passwords do not match.')).toBeInTheDocument();
    expect(screen.getByLabelText('Confirm password')).toHaveFocus();
  });
});

describe('email verification link', () => {
  const visit = (path: string) => {
    window.history.pushState(null, '', path);
  };
  afterEach(() => {
    visit('/');
  });

  it('activates the account, then offers to log in', async () => {
    const token = 'a'.repeat(64);
    const fetchMock = vi.fn(() => Promise.resolve(new Response(JSON.stringify({ userId: me.userId, isAdmin: false }), { status: 201 })));
    vi.stubGlobal('fetch', fetchMock);
    visit(`/verify#token=${token}`);

    renderWithI18n(<App />);

    expect(await screen.findByRole('heading', { name: 'Email confirmed' })).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith('/api/auth/verify-email', expect.objectContaining({ body: JSON.stringify({ token }) }));
    expect(window.location.pathname).toBe('/app');
    fireEvent.click(screen.getByRole('button', { name: 'Log in' }));
    expect(screen.getByRole('heading', { name: 'Log in' })).toBeInTheDocument();
  });

  it('explains an expired link', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(new Response(JSON.stringify({ message: 'invalid_verification_token' }), { status: 401 }))),
    );
    visit(`/verify#token=${'b'.repeat(64)}`);

    renderWithI18n(<App />);

    expect(await screen.findByRole('heading', { name: 'Activation failed' })).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('invalid or has expired');
  });
});
