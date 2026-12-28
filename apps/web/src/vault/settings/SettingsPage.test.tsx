import type { ApplicationContent } from '@jobist/shared';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ApplicationRow } from '../../lib/applications';
import type * as auth from '../../lib/auth';
import { WrongPasswordError } from '../../lib/auth';
import { getAutoLock } from '../../lib/auto-lock';
import { renderWithI18n } from '../../test-utils';
import { SettingsPage } from './SettingsPage';

// Deriving keys needs crypto.subtle, which jsdom lacks: the request itself is tested in @jobist/client.
const deleteAccount = vi.hoisted(() => vi.fn());
const changePassword = vi.hoisted(() => vi.fn());
vi.mock('../../lib/auth', async (importOriginal) => ({ ...(await importOriginal<typeof auth>()), changePassword, deleteAccount }));

const row = (content: ApplicationContent | null) => ({ application: { id: '1' }, content }) as ApplicationRow;
const ROWS = [row({ v: 1, company: 'Acme', position: 'Dev', status: 'applied', location: 'Lyon' }), row(null)];

const renderPage = (rows: ApplicationRow[] | null = ROWS, locale: 'en' | 'fr' = 'en') => {
  const onLock = vi.fn();
  const onLogOut = vi.fn();
  renderWithI18n(<SettingsPage email="ada@example.com" rows={rows} importAccess={null} onLock={onLock} onLogOut={onLogOut} />, locale);
  return { onLock, onLogOut };
};
const click = (name: string | RegExp) => {
  fireEvent.click(screen.getByRole('button', { name }));
};

beforeEach(() => {
  localStorage.clear();
  deleteAccount.mockReset();
  changePassword.mockReset();
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe('SettingsPage', () => {
  it('shows the account, and locks or logs out', () => {
    const { onLock, onLogOut } = renderPage();
    expect(screen.getByText('ada@example.com')).toBeInTheDocument();
    click('Lock');
    expect(onLock).toHaveBeenCalledOnce();
    click('Log out');
    expect(onLogOut).toHaveBeenCalledOnce();
  });

  describe('changing the password', () => {
    const fill = (label: string, value: string) => {
      fireEvent.change(screen.getByLabelText(label), { target: { value } });
    };
    const open = () => {
      renderPage();
      click('Change…');
      expect(screen.getByLabelText('Current password')).toHaveFocus();
    };

    it('needs the current password, and says when it is done', async () => {
      open();
      fill('Current password', 'wrong');
      fill('New password', 'Correct horse 42!');
      fill('Confirm password', 'Correct horse 42!');
      changePassword.mockRejectedValueOnce(new WrongPasswordError());
      click('Change the password');
      expect(await screen.findByRole('alert')).toHaveTextContent('Incorrect password.');

      fill('Current password', 'right');
      click('Change the password');
      expect(await screen.findByText('Password changed.')).toBeInTheDocument();
      expect(screen.queryByLabelText('Current password')).not.toBeInTheDocument();
      expect(changePassword).toHaveBeenLastCalledWith('right', 'Correct horse 42!');
    });

    it('refuses a weak, mistyped or unchanged new password', () => {
      open();
      fill('Current password', 'Correct horse 42!');
      fill('New password', 'short');
      fill('Confirm password', 'short');
      click('Change the password');
      expect(screen.getByLabelText('New password')).toHaveFocus();

      fill('New password', 'Correct horse 42!');
      click('Change the password');
      expect(screen.getByText('Passwords do not match.')).toBeInTheDocument();

      fill('Confirm password', 'Correct horse 42!');
      click('Change the password');
      expect(screen.getByRole('alert')).toHaveTextContent('same as the current one');
      expect(changePassword).not.toHaveBeenCalled();
    });
  });

  it('switches to the dark theme', () => {
    renderPage();
    click('Theme System');
    fireEvent.click(screen.getByRole('option', { name: 'Dark' }));
    expect(screen.getByRole('button', { name: 'Theme Dark' })).toBeInTheDocument();
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
  });

  it('remembers the automatic lock delay', () => {
    renderPage();
    click('Automatic lock 2 hours');
    fireEvent.click(screen.getByRole('option', { name: '15 minutes' }));
    expect(screen.getByRole('button', { name: 'Automatic lock 15 minutes' })).toBeInTheDocument();
    expect(getAutoLock()).toBe(15);
  });

  it('exports the applications it can read, in the language of the page', async () => {
    let file: Blob | undefined;
    URL.createObjectURL = vi.fn((blob: Blob) => {
      file = blob;
      return 'blob:csv';
    });
    URL.revokeObjectURL = vi.fn();
    const start = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    renderPage(ROWS, 'fr');
    expect(screen.getByText(/1 candidature n’a pas pu être déchiffrée/)).toBeInTheDocument();
    click('Télécharger (1)');
    expect(start).toHaveBeenCalledOnce();
    expect(await file?.text()).toContain('"Acme";"Dev";"Postulée";"";"Lyon"');
  });

  it('still works when the applications could not be loaded', () => {
    renderPage(null);
    expect(screen.getByRole('button', { name: 'Nothing to export' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Log out' })).toBeEnabled();
  });

  it('deletes the account only with the right password', async () => {
    const { onLock } = renderPage();
    click('Delete…');
    const password = screen.getByLabelText('Password');
    expect(password).toHaveFocus();
    fireEvent.change(password, { target: { value: 'wrong' } });
    deleteAccount.mockRejectedValueOnce(new WrongPasswordError());
    click('Delete for good');
    expect(await screen.findByRole('alert')).toHaveTextContent('Incorrect password.');
    expect(onLock).not.toHaveBeenCalled();

    fireEvent.change(password, { target: { value: 'right' } });
    click('Delete for good');
    await waitFor(() => {
      expect(onLock).toHaveBeenCalledOnce();
    });
    expect(deleteAccount).toHaveBeenLastCalledWith('ada@example.com', 'right');
  });
});
