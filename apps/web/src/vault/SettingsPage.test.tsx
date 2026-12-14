import { fireEvent, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { renderWithI18n } from '../test-utils';
import { SettingsPage } from './SettingsPage';

it('gives the account, its actions and the language', () => {
  const onLock = vi.fn();
  const onLogOut = vi.fn();
  renderWithI18n(<SettingsPage email="ada@example.com" onLock={onLock} onLogOut={onLogOut} />);
  expect(screen.getByText('ada@example.com')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Lock' }));
  expect(onLock).toHaveBeenCalledOnce();
  fireEvent.click(screen.getByRole('button', { name: 'Log out' }));
  expect(onLogOut).toHaveBeenCalledOnce();
  expect(screen.getByRole('button', { name: /Language/ })).toBeInTheDocument();
});
