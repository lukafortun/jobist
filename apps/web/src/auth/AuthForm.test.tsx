import { fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderWithI18n } from '../test-utils';
import { register } from '../lib/auth';
import { AuthForm } from './AuthForm';

vi.mock('../lib/auth', async (original) => ({ ...(await original<object>()), register: vi.fn() }));

const renderRegister = () => {
  const onRegistered = vi.fn();
  renderWithI18n(<AuthForm mode="register" onRegistered={onRegistered} onSwitch={vi.fn()} />);
  return {
    onRegistered,
    email: screen.getByLabelText('Email'),
    password: screen.getByLabelText('Password'),
    confirm: screen.getByLabelText('Confirm password'),
    submit: screen.getByRole('button', { name: 'Sign up' }),
  };
};

const type = (input: HTMLElement, value: string) => {
  fireEvent.change(input, { target: { value } });
};

describe('sign-up form checks', () => {
  it('flags a malformed email once the field is left, and clears it live when fixed', () => {
    const { email } = renderRegister();
    type(email, 'ada@gmail');
    expect(screen.queryByText(/does not look like an email/)).not.toBeInTheDocument();

    fireEvent.blur(email);
    expect(screen.getByText(/does not look like an email/)).toBeInTheDocument();
    expect(email).toHaveAttribute('aria-invalid', 'true');

    type(email, 'ada@gmail.com');
    expect(screen.queryByText(/does not look like an email/)).not.toBeInTheDocument();
    expect(email).toHaveAttribute('aria-invalid', 'false');
  });

  it('checks the composition of the password', () => {
    const { password } = renderRegister();
    const rule = (text: string | RegExp) => screen.getByText(text).closest('li');
    type(password, 'abc');
    expect(rule('Contain a lowercase letter')).toHaveAttribute('data-state', 'met');
    expect(rule('Contain an uppercase letter')).toHaveAttribute('data-state', 'pending');

    fireEvent.blur(password);
    expect(rule('Contain an uppercase letter')).toHaveAttribute('data-state', 'unmet');
    expect(rule('Contain a digit')).toHaveAttribute('data-state', 'unmet');
    expect(rule(/special character/)).toHaveAttribute('data-state', 'unmet');

    type(password, 'Abc-def-ghi-42');
    for (const text of ['Contain an uppercase letter', 'Contain a lowercase letter', 'Contain a digit']) {
      expect(rule(text)).toHaveAttribute('data-state', 'met');
    }
    expect(password).toHaveAttribute('aria-invalid', 'false');
  });

  it('ticks the password rules as the user types', () => {
    const { password } = renderRegister();
    const length = () => screen.getByText(/at least 12 characters/).closest('li');

    type(password, 'short');
    expect(length()).toHaveAttribute('data-state', 'pending');
    expect(length()).toHaveTextContent('(5/12)');

    fireEvent.blur(password);
    expect(length()).toHaveAttribute('data-state', 'unmet');

    type(password, 'Correct horse 42!');
    expect(length()).toHaveAttribute('data-state', 'met');
    expect(password).toHaveAttribute('aria-invalid', 'false');
  });

  it('tells whether the confirmation matches', () => {
    const { password, confirm } = renderRegister();
    type(password, 'Correct horse 42!');
    type(confirm, 'Correct');
    expect(screen.queryByText('Passwords do not match.')).not.toBeInTheDocument();

    type(confirm, 'Correct horse 43!');
    expect(screen.getByText('Passwords do not match.')).toBeInTheDocument();

    type(confirm, 'Correct horse 42!');
    expect(screen.getByText('Passwords match.')).toBeInTheDocument();
  });

  it('does not send a wrong form: shows every problem and focuses the first', () => {
    const { onRegistered, email, submit } = renderRegister();
    fireEvent.click(submit);
    expect(onRegistered).not.toHaveBeenCalled();
    expect(email).toHaveFocus();
    expect(screen.getByText('Enter your email address.')).toBeInTheDocument();
    expect(screen.getByText(/at least 12 characters/).closest('li')).toHaveAttribute('data-state', 'unmet');
    expect(screen.getByText('Type your password again.')).toBeInTheDocument();
  });

  it('sends the language of the page, for the confirmation email', async () => {
    const onRegistered = vi.fn();
    vi.mocked(register).mockResolvedValue({ kind: 'verification-sent', recoveryKey: 'ab12' });
    renderWithI18n(<AuthForm mode="register" onRegistered={onRegistered} onSwitch={vi.fn()} />, 'fr');
    type(screen.getByLabelText('E-mail'), 'ada@example.com');
    type(screen.getByLabelText('Mot de passe'), 'Correct horse 42!');
    type(screen.getByLabelText('Confirmer le mot de passe'), 'Correct horse 42!');
    fireEvent.click(screen.getByRole('button', { name: 'S’inscrire' }));
    await waitFor(() => {
      expect(onRegistered).toHaveBeenCalled();
    });
    expect(register).toHaveBeenCalledWith('ada@example.com', 'Correct horse 42!', 'fr');
  });

  it('is translated', () => {
    renderWithI18n(<AuthForm mode="register" onRegistered={vi.fn()} onSwitch={vi.fn()} />, 'fr');
    fireEvent.click(screen.getByRole('button', { name: 'S’inscrire' }));
    expect(screen.getByText('Saisissez votre adresse e-mail.')).toBeInTheDocument();
    expect(screen.getByText(/Contenir au moins 12 caractères/)).toBeInTheDocument();
  });
});

describe('login form', () => {
  it('shows no sign-up checks', () => {
    renderWithI18n(<AuthForm mode="login" onDone={vi.fn()} onSwitch={vi.fn()} onForgot={vi.fn()} />);
    expect(screen.queryByText('Your password must:')).not.toBeInTheDocument();
  });
});
