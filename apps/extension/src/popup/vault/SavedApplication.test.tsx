import { ApiError, today, type DecryptedRow } from '@jobist/client';
import type { ApplicationContent } from '@jobist/shared';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { addApplication, findByUrl, updateStatus } from '../../lib/vault';
import { fakeChromeState } from '../../test-chrome';
import { renderWithI18n } from '../../test-utils';
import { CurrentTab } from './CurrentTab';

vi.mock('../../lib/vault', async (original) => ({
  ...(await original<object>()),
  addApplication: vi.fn(() => Promise.resolve()),
  findByUrl: vi.fn(),
  updateStatus: vi.fn(),
}));

const URL_ = 'https://jobs.example.com/42';
const POSTING = `<script type="application/ld+json">${JSON.stringify({
  '@type': 'JobPosting',
  title: 'Designer',
  hiringOrganization: { name: 'Sirius Tech' },
  description: 'Draw things.',
})}</script>`;

const row = (content: Partial<ApplicationContent>, id = 'a1'): DecryptedRow => ({
  application: { id, keyVersion: 1, ciphertext: '', iv: '', urlIndex: null, revision: 1, createdAt: '', updatedAt: '' },
  content: { v: 1, company: 'Sirius Tech', position: 'Designer', status: 'saved', url: URL_, ...content },
});

beforeEach(() => {
  vi.clearAllMocks();
  fakeChromeState().tab = { id: 1, url: URL_, title: 'Designer' };
  fakeChromeState().html = POSTING;
  vi.mocked(updateStatus).mockImplementation((old, status, appliedAt) => {
    const { appliedAt: _, ...content } = old.content;
    return Promise.resolve({ ...old, content: { ...content, status, ...(appliedAt && { appliedAt }) } });
  });
});

/** Opens the popup on a page saved as these applications. */
const open = async (rows: DecryptedRow[], quickSave = false) => {
  vi.mocked(findByUrl).mockResolvedValue(rows);
  renderWithI18n(<CurrentTab quickSave={quickSave} />);
  await screen.findByText('Already in your vault');
};
const setStatus = (value: string) => {
  fireEvent.change(screen.getByLabelText('Status'), { target: { value } });
};
const button = (name: string) => screen.getByRole('button', { name });

describe('a page already in the vault', () => {
  it('has its status updated, instead of being saved twice', async () => {
    const saved = row({});
    await open([saved]);
    expect(screen.queryByLabelText('Company')).not.toBeInTheDocument();
    expect(button('Update')).toBeDisabled();

    setStatus('applied');
    expect(screen.getByLabelText('Applied on')).toHaveValue(today());
    fireEvent.click(button('Update'));

    expect(await screen.findByText('Updated.')).toBeInTheDocument();
    expect(updateStatus).toHaveBeenCalledExactlyOnceWith(saved, 'applied', today());
    expect(addApplication).not.toHaveBeenCalled();
    expect(button('Update')).toBeDisabled();
  });

  it('updates the latest version when the status changes again', async () => {
    await open([row({})]);
    setStatus('applied');
    fireEvent.click(button('Update'));
    await screen.findByText('Updated.');

    setStatus('interview');
    expect(screen.queryByText('Updated.')).not.toBeInTheDocument();
    fireEvent.click(button('Update'));
    await screen.findByText('Updated.');
    const [latest, status, appliedAt] = vi.mocked(updateStatus).mock.lastCall!;
    expect(latest.content.status).toBe('applied');
    expect([status, appliedAt]).toEqual(['interview', today()]);
  });

  it('keeps the date it has, and does not guess one it lacks', async () => {
    await open([row({ status: 'interview' })]);
    setStatus('applied');
    expect(screen.getByLabelText('Applied on')).toHaveValue('');
  });

  it('can have only its date corrected', async () => {
    const saved = row({ status: 'applied', appliedAt: '2026-01-15' });
    await open([saved]);
    expect(screen.getByLabelText('Applied on')).toHaveValue('2026-01-15');
    fireEvent.change(screen.getByLabelText('Applied on'), { target: { value: '2026-01-10' } });
    fireEvent.click(button('Update'));
    await screen.findByText('Updated.');
    expect(updateStatus).toHaveBeenCalledWith(saved, 'applied', '2026-01-10');
  });

  it('explains a change made elsewhere, and keeps the choice', async () => {
    vi.mocked(updateStatus).mockRejectedValue(new ApiError(409, 'revision_conflict'));
    await open([row({})]);
    setStatus('rejected');
    fireEvent.click(button('Update'));
    expect(await screen.findByText(/changed elsewhere/)).toBeInTheDocument();
    expect(screen.getByLabelText('Status')).toHaveValue('rejected');
  });

  it('is read-only when a newer version of Jobist wrote it', async () => {
    await open([row({ v: 99 })]);
    expect(screen.getByText(/update the extension/)).toBeInTheDocument();
    expect(screen.queryByLabelText('Status')).not.toBeInTheDocument();
  });

  it('shows each application when there are several', async () => {
    await open([row({}), row({ status: 'rejected' }, 'a2')]);
    expect(screen.getAllByRole('form', { name: 'Sirius Tech — Designer' })).toHaveLength(2);
  });

  it('can still be saved again, on request only, even with the shortcut that saves', async () => {
    await open([row({ status: 'rejected' })], true);
    fireEvent.click(button('Save another application for this page'));
    expect(await screen.findByLabelText('Company')).toHaveValue('Sirius Tech');
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(addApplication).not.toHaveBeenCalled();
    fireEvent.click(button('Save again'));
    await waitFor(() => {
      expect(addApplication).toHaveBeenCalledOnce();
    });
  });
});

it('says a new posting was saved, then offers to update it', async () => {
  vi.mocked(findByUrl).mockResolvedValueOnce([]).mockResolvedValue([row({})]);
  renderWithI18n(<CurrentTab quickSave={false} />);
  fireEvent.click(await screen.findByRole('button', { name: 'Save this posting' }));
  expect(await screen.findByText('Saved to your vault.')).toBeInTheDocument();
  expect(await screen.findByRole('button', { name: 'Update' })).toBeDisabled();
});
