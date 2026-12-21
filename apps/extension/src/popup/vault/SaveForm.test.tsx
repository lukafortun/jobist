import { today } from '@jobist/client';
import { fireEvent, screen } from '@testing-library/react';
import { StrictMode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { addApplication } from '../../lib/vault';
import { SaveForm } from './SaveForm';
import { renderWithI18n } from '../../test-utils';

vi.mock('../../lib/vault', () => ({ addApplication: vi.fn(() => Promise.resolve()) }));

describe('SaveForm', () => {
  it('starts with what the page says, and saves it with the description', async () => {
    const onSaved = vi.fn(() => Promise.resolve());
    renderWithI18n(
      <SaveForm
        url="https://jobs.example.com/42"
        posting={{ company: 'Sirius Tech', position: 'Backend developer', location: 'Lyon', description: 'Build APIs.' }}
        again={false}
        quickSave={false}
        onSaved={onSaved}
      />,
    );
    expect(screen.getByLabelText('Company')).toHaveValue('Sirius Tech');
    expect(screen.getByLabelText('Position')).toHaveValue('Backend developer');
    expect(screen.getByLabelText('Salary')).toHaveValue('');
    expect(screen.getByText(/description is saved too \(11 characters\)/)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Salary'), { target: { value: '50k€' } });
    fireEvent.change(screen.getByLabelText('Notes'), { target: { value: ' Ask for Ada.\n' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save this posting' }));

    expect(await screen.findByText('Saved to your vault.')).toBeInTheDocument();
    expect(addApplication).toHaveBeenCalledWith({
      company: 'Sirius Tech',
      position: 'Backend developer',
      status: 'saved',
      url: 'https://jobs.example.com/42',
      location: 'Lyon',
      salary: '50k€',
      description: 'Build APIs.',
      notes: 'Ask for Ada.',
    });
    expect(onSaved).toHaveBeenCalled();
  });

  it('says what the page did not give, until it is filled, and takes a pasted description', async () => {
    renderWithI18n(
      <SaveForm
        url="https://jobs.example.com/43"
        posting={{ company: 'Sirius Tech', position: 'Designer' }}
        again={false}
        quickSave={false}
        onSaved={() => Promise.resolve()}
      />,
    );
    expect(screen.getByLabelText('Company')).not.toHaveAccessibleDescription();
    expect(screen.getByLabelText('Location')).toHaveAccessibleDescription('Not found on this page.');
    const description = screen.getByLabelText('Description');
    expect(description).toHaveAccessibleDescription(/^Not found on this page: copy it/);

    fireEvent.change(description, { target: { value: ' Draw things.\n' } });
    expect(description).not.toHaveAccessibleDescription();
    fireEvent.click(screen.getByRole('button', { name: 'Save this posting' }));

    expect(await screen.findByText('Saved to your vault.')).toBeInTheDocument();
    expect(addApplication).toHaveBeenLastCalledWith({
      company: 'Sirius Tech',
      position: 'Designer',
      status: 'saved',
      url: 'https://jobs.example.com/43',
      description: 'Draw things.',
    });
  });

  describe('application date', () => {
    const posting = { company: 'Sirius Tech', position: 'Designer', description: 'Draw things.' };
    const url = 'https://jobs.example.com/45';
    const open = () => {
      renderWithI18n(<SaveForm url={url} posting={posting} again={false} quickSave={false} onSaved={() => Promise.resolve()} />);
    };
    const setStatus = (value: string) => {
      fireEvent.change(screen.getByLabelText('Status'), { target: { value } });
    };
    const setDate = (value: string) => {
      fireEvent.change(screen.getByLabelText('Applied on'), { target: { value } });
    };
    const save = async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Save this posting' }));
      await screen.findByText('Saved to your vault.');
    };

    it('is today when the posting is saved as applied', async () => {
      open();
      expect(screen.queryByLabelText('Applied on')).not.toBeInTheDocument();
      setStatus('applied');
      expect(screen.getByLabelText('Applied on')).toHaveValue(today());
      await save();
      expect(addApplication).toHaveBeenLastCalledWith({ ...posting, url, status: 'applied', appliedAt: today() });
    });

    it('can be changed', async () => {
      open();
      setStatus('applied');
      setDate('2026-01-15');
      await save();
      expect(addApplication).toHaveBeenLastCalledWith({ ...posting, url, status: 'applied', appliedAt: '2026-01-15' });
    });

    it('is not guessed for an application already further along', async () => {
      open();
      setStatus('applied');
      setStatus('interview');
      expect(screen.getByLabelText('Applied on')).toHaveValue('');
      await save();
      expect(addApplication).toHaveBeenLastCalledWith({ ...posting, url, status: 'interview' });
    });

    it('is left out of a posting not applied to', async () => {
      open();
      setStatus('applied');
      setDate('2026-01-15');
      setStatus('saved');
      await save();
      expect(addApplication).toHaveBeenLastCalledWith({ ...posting, url, status: 'saved' });
    });
  });

  describe('opened by the shortcut that saves', () => {
    const posting = { company: 'Sirius Tech', position: 'Designer', description: 'Draw things.' };
    const open = (props: Partial<Parameters<typeof SaveForm>[0]>) => {
      vi.mocked(addApplication).mockClear();
      renderWithI18n(
        <StrictMode>
          <SaveForm
            url="https://jobs.example.com/44"
            posting={posting}
            again={false}
            quickSave
            onSaved={() => Promise.resolve()}
            {...props}
          />
        </StrictMode>,
      );
    };

    it('saves right away, once', async () => {
      open({});
      expect(await screen.findByText('Saved to your vault.')).toBeInTheDocument();
      expect(addApplication).toHaveBeenCalledExactlyOnceWith({
        ...posting,
        status: 'saved',
        url: 'https://jobs.example.com/44',
      });
    });

    it('lets the user check the form when something is missing', async () => {
      open({ posting: { company: 'Sirius Tech', position: 'Designer' } });
      expect(screen.getByRole('status')).toHaveTextContent('Not saved yet');
      await new Promise((resolve) => setTimeout(resolve, 50));
      expect(addApplication).not.toHaveBeenCalled();
    });

    it('does not save a page twice', async () => {
      open({ again: true });
      expect(screen.getByRole('button', { name: 'Save again' })).toBeEnabled();
      await new Promise((resolve) => setTimeout(resolve, 50));
      expect(addApplication).not.toHaveBeenCalled();
    });
  });
});
