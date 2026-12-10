import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Popup } from './Popup';
import { fakeChromeState } from '../test-chrome';

const device = {
  serverUrl: 'https://jobist.example.com',
  deviceId: 'device-1',
  deviceToken: 'token',
  userId: 'user-1',
  email: 'ada@example.com',
};

describe('Popup', () => {
  it('asks for the server first', async () => {
    render(<Popup />);
    expect(await screen.findByRole('heading', { name: 'Connect to your Jobist' })).toBeInTheDocument();
  });

  it('refuses a plain HTTP server, without asking for any access', async () => {
    render(<Popup />);
    fireEvent.change(await screen.findByLabelText('Server'), { target: { value: 'http://jobist.example.com' } });
    fireEvent.click(screen.getByRole('button', { name: 'Connect' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('HTTPS');
    expect(fakeChromeState().requestedOrigins).toEqual([]);
  });

  it('asks to log in once the server is chosen', async () => {
    fakeChromeState().local.set('serverUrl', 'https://jobist.example.com');
    render(<Popup />);
    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument();
    expect(screen.getByText('jobist.example.com')).toBeInTheDocument();
  });

  it('asks only for the password when logged in but locked', async () => {
    fakeChromeState().local.set('serverUrl', device.serverUrl);
    fakeChromeState().local.set('device', device);
    render(<Popup />);
    expect(await screen.findByRole('heading', { name: 'Unlock' })).toBeInTheDocument();
    expect(screen.getByText(/ada@example\.com/)).toBeInTheDocument();
    expect(screen.queryByLabelText('Email')).not.toBeInTheDocument();
  });
});
