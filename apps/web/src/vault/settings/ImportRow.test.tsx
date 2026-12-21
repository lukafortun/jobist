import { ApiError } from '@jobist/client';
import type { ApplicationContent } from '@jobist/shared';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApplication, type ApplicationRow } from '../../lib/applications';
import { renderWithI18n } from '../../test-utils';
import { ImportRow, type ImportAccess } from './ImportRow';

vi.mock('../../lib/applications', async (original) => ({ ...(await original<object>()), createApplication: vi.fn() }));

const row = (content: ApplicationContent) => ({ application: { id: content.company }, content }) as ApplicationRow;
const acme = row({ v: 1, company: 'Acme', position: 'Dev', status: 'interview' });
const FILE = 'Company,Position,Status\nNew,Dev,Applied\nAcme,Dev,Applied\nOld,Dev,Rejected\nBroken,Dev,?\n';

const companies = () => vi.mocked(createApplication).mock.calls.map(([, , content]) => content.company);
const click = (name: string) => {
  fireEvent.click(screen.getByRole('button', { name }));
};
const pick = (text: string) => {
  fireEvent.change(screen.getByLabelText('Import applications', { selector: 'input' }), { target: { files: [new File([text], 'jobist.csv')] } });
};
const setUp = () => {
  const onImported = vi.fn();
  const access = { session: {}, keys: {}, onImported } as unknown as ImportAccess;
  renderWithI18n(<ImportRow rows={[acme]} access={access} />);
  return onImported;
};

beforeEach(() => {
  vi.mocked(createApplication).mockReset().mockImplementation((_session, _keys, content) => Promise.resolve(row(content) as never));
});
afterEach(() => {
  vi.useRealTimers();
});

describe('ImportRow', () => {
  it('says what it found, then saves the new ones, the most recent last', async () => {
    const onImported = setUp();
    pick(FILE);
    expect(await screen.findByText('2 applications to import.')).toBeInTheDocument();
    expect(screen.getByText(/1 is already in your vault/)).toBeInTheDocument();
    expect(screen.getByText('1 unreadable row, left out: 5.')).toBeInTheDocument();
    expect(createApplication).not.toHaveBeenCalled();

    click('Import');
    expect(await screen.findByText('2 applications imported.')).toBeInTheDocument();
    expect(companies()).toEqual(['Old', 'New']);
    expect(onImported).toHaveBeenCalledTimes(2);
  });

  it('goes on where it stopped after a failure', async () => {
    setUp();
    pick(FILE);
    await screen.findByText('2 applications to import.');
    vi.mocked(createApplication).mockResolvedValueOnce(acme as never).mockRejectedValueOnce(new TypeError('Failed to fetch'));
    click('Import');
    expect(await screen.findByRole('alert')).toHaveTextContent('Server unreachable.');
    expect(screen.getByText('1 / 2')).toBeInTheDocument();
    click('Import');
    await screen.findByText('2 applications imported.');
    expect(companies()).toEqual(['Old', 'New', 'New']);
  });

  it('waits when the server gets too many requests', async () => {
    setUp();
    pick(FILE);
    await screen.findByText('2 applications to import.');
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.mocked(createApplication).mockRejectedValueOnce(new ApiError(429, 'too_many_requests'));
    click('Import');
    await vi.advanceTimersByTimeAsync(9_000);
    expect(createApplication).toHaveBeenCalledOnce();
    await vi.advanceTimersByTimeAsync(2_000);
    await waitFor(() => {
      expect(screen.getByText('2 applications imported.')).toBeInTheDocument();
    });
    expect(companies()).toEqual(['Old', 'Old', 'New']);
  });

  it('has nothing to do with a file already imported', async () => {
    setUp();
    pick('Company,Position,Status\nAcme,Dev,Applied\n');
    expect(await screen.findByText('No new application in this file.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Import' })).not.toBeInTheDocument();
  });

  it('refuses a file that is not an export', async () => {
    setUp();
    pick('hello');
    expect(await screen.findByRole('alert')).toHaveTextContent('not a Jobist export');
  });

  it('waits for the applications to be loaded', () => {
    renderWithI18n(<ImportRow rows={null} access={null} />);
    expect(screen.getByRole('button', { name: 'Choose a file…' })).toBeDisabled();
  });
});
