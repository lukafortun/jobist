import type { ApplicationKeys } from '@jobist/crypto';
import { APPLICATION_CONTENT_VERSION, type ApplicationContent } from '@jobist/shared';
import { fireEvent, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../lib/api';
import type * as applications from '../lib/applications';
import type { ApplicationRow } from '../lib/applications';
import type { Session } from '../lib/auth';
import { renderWithI18n, smallScreen } from '../test-utils';
import { ApplicationsPage } from './ApplicationsPage';

// Encryption needs crypto.subtle, which jsdom lacks: the update itself is tested in lib/applications.test.ts.
const updateApplication = vi.hoisted(() => vi.fn());
vi.mock('../lib/applications', async (importOriginal) => ({
  ...(await importOriginal<typeof applications>()),
  updateApplication,
}));

let next = 0;
const row = (content: Omit<ApplicationContent, 'v'> | null): ApplicationRow => {
  next += 1;
  return {
    application: {
      id: `00000000-0000-4000-8000-${String(next).padStart(12, '0')}`,
      keyVersion: 1,
      ciphertext: '',
      iv: '',
      urlIndex: null,
      revision: 1,
      createdAt: '2026-12-01T10:00:00Z',
      updatedAt: '2026-12-01T10:00:00Z',
    },
    content: content && { v: APPLICATION_CONTENT_VERSION, ...content },
  };
};

const ROWS = [
  row({ company: 'Sirius Tech', position: 'Backend Node.js', status: 'applied', url: 'https://www.hellowork.com/emploi/offre/1.html', location: 'Nantes', salary: '40–45 k€', appliedAt: '2026-12-03' }),
  row({ company: 'Atlantis Cloud', position: 'Ingénieur DevOps', status: 'interview', location: 'Remote', description: 'Pipelines CI/CD.\nÉquipe de 6.', notes: 'Entretien le 12.' }),
  row({ company: 'Océane Soft', position: 'Développeur Java', status: 'applied', location: 'Rennes' }),
  row({ company: 'Kelvin Labs', position: 'Développeur TypeScript', status: 'saved' }),
  row(null),
];

const session: Session = { userId: 'u', email: 'a@example.com', dekVersion: 1, dek: new Uint8Array(32) };
const keys = {} as ApplicationKeys;

const renderPage = (scope: 'tracked' | 'saved', locale: 'en' | 'fr' = 'en', onDeleted = vi.fn(), onSaved = vi.fn()) =>
  renderWithI18n(<ApplicationsPage scope={scope} session={session} keys={keys} rows={ROWS} onSaved={onSaved} onDeleted={onDeleted} />, locale);

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const companies = () => screen.queryAllByRole('row').slice(1).map((r) => within(r).queryAllByRole('cell')[0]?.textContent);

describe('ApplicationsPage', () => {
  it('lists the tracked applications, without the saved postings', () => {
    renderPage('tracked');
    expect(screen.getByRole('heading', { name: 'My applications' })).toBeInTheDocument();
    expect(screen.getByText('4 applications tracked')).toBeInTheDocument();
    expect(companies()).toEqual(['Sirius Tech', 'Atlantis Cloud', 'Océane Soft', 'Unable to decrypt this application.']);

    const sirius = screen.getByRole('row', { name: /Sirius Tech/ });
    expect(within(sirius).getByText('Applied')).toHaveAttribute('data-status', 'applied');
    expect(within(sirius).getByRole('link', { name: 'hellowork.com/emploi/…' })).toHaveAttribute('href', 'https://www.hellowork.com/emploi/offre/1.html');
    expect(within(screen.getByRole('row', { name: /Atlantis Cloud/ })).getAllByText('—')).toHaveLength(3);
  });

  it('filters by status, with a count per status', () => {
    renderPage('tracked');
    const filters = screen.getByRole('group', { name: 'Filter by status' });
    expect(within(filters).getAllByRole('button').map((b) => b.textContent)).toEqual(['All 4', 'Applied 2', 'Interview 1']);

    fireEvent.click(within(filters).getByRole('button', { name: 'Interview 1' }));
    expect(companies()).toEqual(['Atlantis Cloud']);
    expect(within(filters).getByRole('button', { name: 'Interview 1' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('searches company, position and location, ignoring case and accents', () => {
    renderPage('tracked');
    const search = screen.getByRole('searchbox', { name: /Search/ });
    fireEvent.change(search, { target: { value: 'oceane' } });
    expect(companies()).toEqual(['Océane Soft']);
    fireEvent.change(search, { target: { value: 'NANTES backend' } });
    expect(companies()).toEqual(['Sirius Tech']);
    fireEvent.change(search, { target: { value: 'nobody' } });
    expect(screen.getByText('No application matches this search.')).toBeInTheDocument();
  });

  it('shows the saved postings on their own page', () => {
    renderPage('saved');
    expect(screen.getByRole('heading', { name: 'Saved postings' })).toBeInTheDocument();
    expect(screen.getByText('1 saved posting')).toBeInTheDocument();
    expect(companies()).toEqual(['Kelvin Labs']);
    expect(screen.queryByRole('group', { name: 'Filter by status' })).not.toBeInTheDocument();
  });

  it('opens the add dialog, and closes it with Escape', () => {
    renderPage('tracked');
    const add = screen.getByRole('button', { name: /Add a posting/ });
    add.focus(); // A real click focuses the button; fireEvent.click does not.
    fireEvent.click(add);
    const dialog = screen.getByRole('dialog', { name: 'Add a posting' });
    expect(within(dialog).getByLabelText('Company')).toHaveFocus();
    expect(within(dialog).getByLabelText('Status')).toHaveValue('applied');
    expect(within(dialog).getByLabelText('Job description')).toHaveAttribute('maxlength', '30000');

    fireEvent.keyDown(dialog, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(add).toHaveFocus();
  });

  it('is translated', () => {
    renderPage('tracked', 'fr');
    expect(screen.getByRole('heading', { name: 'Mes candidatures' })).toBeInTheDocument();
    expect(screen.getByText('4 candidatures suivies')).toBeInTheDocument();
    expect(within(screen.getByRole('table')).getAllByText('Postulée')).toHaveLength(2);
    expect(screen.getByText('03/12/2026')).toBeInTheDocument();
  });

  it('opens the details of an application, from the row or from its button', () => {
    renderPage('tracked');
    fireEvent.click(screen.getByText('Ingénieur DevOps'));
    let dialog = screen.getByRole('dialog', { name: 'Atlantis Cloud' });
    expect(within(dialog).getByText('Pipelines CI/CD. Équipe de 6.', { normalizer: (t) => t.replace(/\s+/g, ' ') })).toBeInTheDocument();
    expect(within(dialog).getByText('Entretien le 12.')).toBeInTheDocument();
    expect(within(dialog).getByText('Interview')).toHaveAttribute('data-status', 'interview');
    // The cross and the "Close" button both close it.
    fireEvent.click(within(dialog).getAllByRole('button', { name: 'Close' })[0]!);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Details of Sirius Tech' }));
    dialog = screen.getByRole('dialog', { name: 'Sirius Tech' });
    expect(within(dialog).getByRole('link', { name: 'hellowork.com/emploi/offre/1.html' })).toBeInTheDocument();
  });

  it('asks before deleting, then deletes', async () => {
    const fetch = vi.fn(() => Promise.resolve(new Response(null, { status: 204 })));
    vi.stubGlobal('fetch', fetch);
    const onDeleted = vi.fn();
    renderPage('tracked', 'en', onDeleted);
    fireEvent.click(screen.getByRole('button', { name: 'Details of Atlantis Cloud' }));

    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(fetch).not.toHaveBeenCalled();
    expect(screen.getByText(/cannot be undone/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Delete permanently' }));
    await vi.waitFor(() => {
      expect(onDeleted).toHaveBeenCalledWith(ROWS[1]!.application.id);
    });
    expect(fetch).toHaveBeenCalledWith(`/api/applications/${ROWS[1]!.application.id}`, expect.objectContaining({ method: 'DELETE' }));
  });

  it('treats an application already deleted elsewhere as deleted', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response(JSON.stringify({ message: 'not_found' }), { status: 404 }))));
    const onDeleted = vi.fn();
    renderPage('tracked', 'en', onDeleted);
    fireEvent.click(screen.getByRole('button', { name: 'Details of Sirius Tech' }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete permanently' }));
    await vi.waitFor(() => {
      expect(onDeleted).toHaveBeenCalledOnce();
    });
  });

  it('edits from the details: the form is filled in, and closing it goes back to the details', () => {
    renderPage('tracked');
    fireEvent.click(screen.getByRole('button', { name: 'Details of Atlantis Cloud' }));
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));

    const form = screen.getByRole('dialog', { name: 'Edit the application' });
    expect(within(form).getByLabelText('Company')).toHaveValue('Atlantis Cloud');
    expect(within(form).getByLabelText('Status')).toHaveValue('interview');
    expect(within(form).getByLabelText('Job description')).toHaveValue('Pipelines CI/CD.\nÉquipe de 6.');
    expect(within(form).getByRole('button', { name: 'Save' })).toBeInTheDocument();

    fireEvent.click(within(form).getByRole('button', { name: 'Cancel' }));
    expect(screen.getByRole('dialog', { name: 'Atlantis Cloud' })).toBeInTheDocument();
  });

  it('changes the status from the table, without opening the details', async () => {
    updateApplication.mockImplementation((_session: unknown, _keys: unknown, row: ApplicationRow, content: ApplicationContent) =>
      Promise.resolve({ application: { ...row.application, revision: 2 }, content }),
    );
    const onSaved = vi.fn();
    renderPage('tracked', 'en', vi.fn(), onSaved);

    fireEvent.click(screen.getByRole('button', { name: 'Status of Atlantis Cloud Interview' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    const list = screen.getByRole('listbox', { name: 'Status of Atlantis Cloud' });
    expect(within(list).getByRole('option', { name: 'Interview' })).toHaveAttribute('aria-selected', 'true');

    fireEvent.click(within(list).getByRole('option', { name: 'Offer' }));
    await vi.waitFor(() => {
      expect(onSaved).toHaveBeenCalledOnce();
    });
    const [, , row, content] = updateApplication.mock.calls[0] as [unknown, unknown, ApplicationRow, ApplicationContent];
    expect(row.application.id).toBe(ROWS[1]!.application.id);
    // Only the status changes; the rest is kept.
    expect(content).toEqual({ ...ROWS[1]!.content, status: 'offer' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('shows why a status change failed', async () => {
    updateApplication.mockRejectedValue(new ApiError(409, 'revision_conflict'));
    renderPage('tracked');
    fireEvent.click(screen.getByRole('button', { name: 'Status of Sirius Tech Applied' }));
    fireEvent.click(screen.getByRole('option', { name: 'Rejected' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('changed elsewhere');
  });

  it('sorts by a column: ascending, descending, then back to the default order', () => {
    renderPage('tracked');
    const header = () => screen.getByRole('columnheader', { name: /Company/ });
    const byCompany = screen.getByRole('button', { name: 'Company' });
    const defaultOrder = companies();

    fireEvent.click(byCompany);
    expect(header()).toHaveAttribute('aria-sort', 'ascending');
    expect(companies()).toEqual(['Atlantis Cloud', 'Océane Soft', 'Sirius Tech', 'Unable to decrypt this application.']);

    fireEvent.click(byCompany);
    expect(header()).toHaveAttribute('aria-sort', 'descending');
    expect(companies()).toEqual(['Sirius Tech', 'Océane Soft', 'Atlantis Cloud', 'Unable to decrypt this application.']);

    fireEvent.click(byCompany);
    expect(header()).not.toHaveAttribute('aria-sort');
    expect(companies()).toEqual(defaultOrder);
  });

  describe('on a small screen', () => {
    const cards = () => screen.getAllByRole('listitem').map((li) => li.querySelector('strong')?.textContent ?? li.textContent);

    it('shows cards instead of the table, which open the details', () => {
      smallScreen();
      renderPage('tracked');
      expect(screen.queryByRole('table')).not.toBeInTheDocument();
      expect(cards()).toEqual(['Sirius Tech', 'Atlantis Cloud', 'Océane Soft', 'Unable to decrypt this application.']);
      const [sirius] = screen.getAllByRole('listitem');
      expect(within(sirius!).getAllByRole('definition').map((fact) => fact.textContent)).toEqual(['Nantes', '40–45 k€', 'Dec 3, 2026']);
      expect(within(sirius!).getByText('Location')).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: 'Atlantis Cloud Ingénieur DevOps' }));
      expect(screen.getByRole('dialog', { name: 'Atlantis Cloud' })).toBeInTheDocument();
    });

    it('sorts the cards from a menu', () => {
      smallScreen();
      renderPage('tracked');
      fireEvent.change(screen.getByLabelText('Sort by'), { target: { value: 'company' } });
      expect(cards().slice(0, 3)).toEqual(['Atlantis Cloud', 'Océane Soft', 'Sirius Tech']);
      fireEvent.change(screen.getByLabelText('Sort by'), { target: { value: 'updated' } });
      expect(cards()[0]).toBe('Sirius Tech');
    });

    it('changes the status from the card, without opening it', async () => {
      smallScreen();
      updateApplication.mockClear().mockImplementation((_s, _k, row: ApplicationRow, content: ApplicationContent) => Promise.resolve({ ...row, content }));
      renderPage('tracked');
      fireEvent.click(screen.getByRole('button', { name: /Status of Sirius Tech/ }));
      fireEvent.click(screen.getByRole('option', { name: 'Interview' }));
      await vi.waitFor(() => {
        expect(updateApplication).toHaveBeenCalledOnce();
      });
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });
});
