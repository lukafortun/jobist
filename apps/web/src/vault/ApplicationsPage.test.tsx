import type { ApplicationKeys } from '@jobist/crypto';
import { APPLICATION_CONTENT_VERSION, type ApplicationContent } from '@jobist/shared';
import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { ApplicationRow } from '../lib/applications';
import type { Session } from '../lib/auth';
import { renderWithI18n } from '../test-utils';
import { ApplicationsPage } from './ApplicationsPage';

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
  row({ company: 'Atlantis Cloud', position: 'Ingénieur DevOps', status: 'interview', location: 'Remote' }),
  row({ company: 'Océane Soft', position: 'Développeur Java', status: 'applied', location: 'Rennes' }),
  row({ company: 'Kelvin Labs', position: 'Développeur TypeScript', status: 'saved' }),
  row(null),
];

const session: Session = { userId: 'u', email: 'a@example.com', dekVersion: 1, dek: new Uint8Array(32) };
const keys = {} as ApplicationKeys;

const renderPage = (scope: 'tracked' | 'saved', locale: 'en' | 'fr' = 'en') =>
  renderWithI18n(<ApplicationsPage scope={scope} session={session} keys={keys} rows={ROWS} onAdded={vi.fn()} />, locale);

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
    expect(within(screen.getByRole('table')).getAllByText('Postulé')).toHaveLength(2);
    expect(screen.getByText('03/12/2026')).toBeInTheDocument();
  });
});
