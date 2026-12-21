import { ApiError, editedContent, today, type DecryptedRow } from '@jobist/client';
import type { ApplicationContent } from '@jobist/shared';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { addApplication, findByUrl, updateSaved } from '../../lib/vault';
import { fakeChromeState } from '../../test-chrome';
import { renderWithI18n } from '../../test-utils';
import { CurrentTab } from './CurrentTab';

vi.mock('../../lib/vault', async (original) => ({
  ...(await original<object>()),
  addApplication: vi.fn(() => Promise.resolve()),
  findByUrl: vi.fn(),
  updateSaved: vi.fn(),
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
  vi.mocked(updateSaved).mockImplementation((old, changes) =>
    Promise.resolve({ ...old, content: editedContent(old.content, { company: 'Sirius Tech', position: 'Designer', ...changes }) }),
  );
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
    expect(updateSaved).toHaveBeenCalledExactlyOnceWith(saved, { status: 'applied', appliedAt: today(), notes: undefined });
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
    const [latest, changes] = vi.mocked(updateSaved).mock.lastCall!;
    expect(latest.content.status).toBe('applied');
    expect(changes).toEqual({ status: 'interview', appliedAt: today(), notes: undefined });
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
    expect(updateSaved).toHaveBeenCalledWith(saved, { status: 'applied', appliedAt: '2026-01-10', notes: undefined });
  });

  it('has its notes edited, without touching the status or a date that is not shown', async () => {
    const saved = row({ notes: 'Call Ada.', appliedAt: '2026-01-15' });
    await open([saved]);
    const notes = screen.getByLabelText('Notes');
    expect(notes).toHaveValue('Call Ada.');
    expect(button('Update')).toBeDisabled();

    fireEvent.change(notes, { target: { value: 'Call Ada on Monday.\n' } });
    fireEvent.click(button('Update'));
    await screen.findByText('Updated.');
    expect(updateSaved).toHaveBeenCalledWith(saved, { status: 'saved', appliedAt: '2026-01-15', notes: 'Call Ada on Monday.' });
    expect(notes).toHaveValue('Call Ada on Monday.');
  });

  it('can have its notes emptied', async () => {
    const saved = row({ notes: 'Call Ada.' });
    await open([saved]);
    fireEvent.change(screen.getByLabelText('Notes'), { target: { value: ' ' } });
    fireEvent.click(button('Update'));
    await screen.findByText('Updated.');
    expect(updateSaved).toHaveBeenCalledWith(saved, { status: 'saved', appliedAt: undefined, notes: undefined });
  });

  it('explains a change made elsewhere, and keeps the choice', async () => {
    vi.mocked(updateSaved).mockRejectedValue(new ApiError(409, 'revision_conflict'));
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
