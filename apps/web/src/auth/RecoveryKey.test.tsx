import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderWithI18n } from '../test-utils';
import { RecoveryKey } from './RecoveryKey';

describe('RecoveryKey', () => {
  const key = 'AB12 CD34 EF56 7890';

  it('continues only once the user confirms they saved the key', () => {
    const onContinue = vi.fn();
    renderWithI18n(
      <RecoveryKey title="Account created" recoveryKey={key} onContinue={onContinue}>
        <p>Keep it safe.</p>
      </RecoveryKey>,
    );
    expect(screen.getByText(key)).toBeInTheDocument();
    const next = screen.getByRole('button', { name: 'Continue' });
    expect(next).toBeDisabled();

    fireEvent.click(screen.getByLabelText('I have saved my recovery key somewhere safe.'));
    fireEvent.click(next);
    expect(onContinue).toHaveBeenCalledOnce();
  });

  it('copies the key', async () => {
    const writeText = vi.fn(() => Promise.resolve());
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    renderWithI18n(
      <RecoveryKey title="Account created" recoveryKey={key} onContinue={vi.fn()}>
        <p>Keep it safe.</p>
      </RecoveryKey>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Copy' }));
    expect(await screen.findByRole('button', { name: 'Copied' })).toBeInTheDocument();
    expect(writeText).toHaveBeenCalledWith(key);
  });
});
