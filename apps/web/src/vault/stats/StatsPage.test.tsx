import { today, type ApplicationRow } from '@jobist/client';
import type { ApplicationContent } from '@jobist/shared';
import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWithI18n } from '../../test-utils';
import { dateOf, dayOf } from './dates';
import { StatsPage } from './StatsPage';

const daysAgo = (days: number) => dateOf(dayOf(today()) - days).toISOString().slice(0, 10);

const row = (content: Partial<ApplicationContent> | null): ApplicationRow => ({
  application: { id: '', keyVersion: 1, ciphertext: '', iv: '', urlIndex: null, revision: 1, createdAt: new Date().toISOString(), updatedAt: '' },
  content: content && { v: 1, company: 'Acme', position: 'Dev', status: 'applied', ...content },
});

const ROWS = [
  row({ appliedAt: daysAgo(2), url: 'https://www.hellowork.com/1' }),
  row({ appliedAt: daysAgo(3), url: 'https://www.hellowork.com/2' }),
  row({
    appliedAt: daysAgo(20),
    status: 'rejected',
    statusHistory: [{ status: 'applied' }, { status: 'interview', date: daysAgo(12) }, { status: 'rejected', date: daysAgo(5) }],
  }),
  row({ appliedAt: daysAgo(45), status: 'offer' }),
  row(null),
];

/** The value and the note of a tile. */
const tile = (label: string) =>
  [...screen.getByText(label, { selector: 'dt' }).nextElementSibling!.children].map((e) => e.textContent);
const items = (heading: string) =>
  within(screen.getByRole('heading', { name: heading }).closest('section')!).getAllByRole('listitem').map((li) => li.textContent);

describe('StatsPage', () => {
  it('shows the numbers of the last 90 days', () => {
    renderWithI18n(<StatsPage rows={ROWS} />);
    expect(screen.getByRole('button', { name: '90 days' })).toHaveAttribute('aria-pressed', 'true');
    expect(tile('Applications sent')).toEqual(['4', '+4 vs the previous period']);
    expect(tile('Response rate')).toEqual(['50%', '2 responses out of 4']);
    expect(tile('Interviews')).toEqual(['2', '1 offer received']);
    expect(tile('Average response time')).toEqual(['8 d', 'Median: 8 d · 1 response']);
    expect(items('Funnel')).toEqual(['Applied4 · 100%', 'Responses2 · 50%', 'Interviews2 · 50%', 'Offers1 · 25%']);
    expect(items('By current status')).toEqual(['Applied2 · 50%', 'Offer1 · 25%', 'Rejected1 · 25%']);
    expect(items('Applications by source')).toEqual(['HelloWork2', 'No link2']);
    expect(screen.getByText('1 application could not be decrypted and is not counted.')).toBeInTheDocument();
  });

  it('follows the period picked', () => {
    renderWithI18n(<StatsPage rows={ROWS} />);
    fireEvent.click(screen.getByRole('button', { name: '30 days' }));
    expect(tile('Applications sent')).toEqual(['3', '+2 vs the previous period']);
    expect(tile('Interviews')).toEqual(['1', 'No offer received']);
    fireEvent.click(screen.getByRole('button', { name: 'All' }));
    expect(tile('Applications sent')).toEqual(['4', 'Since the start']);
  });

  it('says so when there is nothing to count', () => {
    renderWithI18n(<StatsPage rows={[row({ status: 'saved' }), row({ appliedAt: daysAgo(200) })]} />, 'fr');
    expect(screen.getByText('Aucune candidature envoyée sur cette période.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Tout' }));
    expect(tile('Délai moyen de réponse')).toEqual(['—', 'À partir de vos prochaines réponses']);
  });
});
