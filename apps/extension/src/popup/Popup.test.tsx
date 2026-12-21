import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Popup } from './Popup';
import { fakeChromeState } from '../test-chrome';
import { renderWithI18n } from '../test-utils';

const device = {
  serverUrl: 'https://jobist.example.com',
  deviceId: 'device-1',
  deviceToken: 'token',
  userId: 'user-1',
  email: 'ada@example.com',
};

describe('Popup', () => {
  it('asks for the server first', async () => {
    renderWithI18n(<Popup />);
    expect(await screen.findByRole('heading', { name: 'Connect to your Jobist' })).toBeInTheDocument();
  });

  it('suggests the public server to start with', async () => {
    renderWithI18n(<Popup />);
    expect(await screen.findByLabelText('Server')).toHaveValue('https://jobist.org');
  });

  it('refuses a plain HTTP server, without asking for any access', async () => {
    renderWithI18n(<Popup />);
    fireEvent.change(await screen.findByLabelText('Server'), { target: { value: 'http://jobist.example.com' } });
    fireEvent.click(screen.getByRole('button', { name: 'Connect' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('HTTPS');
    expect(fakeChromeState().requestedOrigins).toEqual([]);
  });

  it('asks to log in once the server is chosen', async () => {
    fakeChromeState().local.set('serverUrl', 'https://jobist.example.com');
    renderWithI18n(<Popup />);
    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument();
    expect(screen.getByText('jobist.example.com')).toBeInTheDocument();
  });

  it('asks only for the password when logged in but locked', async () => {
    fakeChromeState().local.set('serverUrl', device.serverUrl);
    fakeChromeState().local.set('device', device);
    renderWithI18n(<Popup />);
    expect(await screen.findByRole('heading', { name: 'Unlock' })).toBeInTheDocument();
    expect(screen.getByText(/ada@example\.com/)).toBeInTheDocument();
    expect(screen.queryByLabelText('Email')).not.toBeInTheDocument();
  });

  it('switches between light and dark, and remembers it', async () => {
    renderWithI18n(<Popup />);
    fireEvent.click(await screen.findByRole('button', { name: 'Switch to dark mode' }));
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
    expect(fakeChromeState().local.get('theme')).toBe('dark');

    // Back to the browser's own mode: follows it again.
    fireEvent.click(screen.getByRole('button', { name: 'Switch to light mode' }));
    expect(document.documentElement).not.toHaveAttribute('data-theme');
    expect(fakeChromeState().local.get('theme')).toBe('system');
  });

  it('is translated, errors included, and follows the language picked', async () => {
    renderWithI18n(<Popup />, 'fr');
    fireEvent.change(await screen.findByLabelText('Serveur'), { target: { value: 'http://jobist.example.com' } });
    fireEvent.click(screen.getByRole('button', { name: 'Continuer' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Entrez l’adresse de votre serveur Jobist');

    fireEvent.change(screen.getByLabelText('Langue'), { target: { value: 'en' } });
    expect(screen.getByRole('alert')).toHaveTextContent('Enter the address of your Jobist server');
    expect(document.documentElement.lang).toBe('en');
  });
});
