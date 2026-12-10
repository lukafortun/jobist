import { APPLICATION_CONTENT_VERSION, type ApplicationContent } from '@jobist/shared';
import { describe, expect, it } from 'vitest';
import type { ApplicationRow } from '../lib/applications';
import { nextSort, salaryAmount, sortRows, type Sort } from './sort';

const row = (company: string, fields: Partial<ApplicationContent> = {}): ApplicationRow => ({
  application: { id: company, keyVersion: 1, ciphertext: '', iv: '', urlIndex: null, revision: 1, createdAt: '', updatedAt: '' },
  content: { v: APPLICATION_CONTENT_VERSION, company, position: 'Dev', status: 'applied', ...fields },
});
const unreadable: ApplicationRow = { ...row('?'), content: null };

const names = (rows: ApplicationRow[]) => rows.map((r) => r.content?.company ?? 'unreadable');
const asc = (column: Sort['column']): Sort => ({ column, direction: 'ascending' });
const desc = (column: Sort['column']): Sort => ({ column, direction: 'descending' });

describe('nextSort', () => {
  it('cycles ascending, descending, default', () => {
    expect(nextSort(null, 'company')).toEqual(asc('company'));
    expect(nextSort(asc('company'), 'company')).toEqual(desc('company'));
    expect(nextSort(desc('company'), 'company')).toBeNull();
    expect(nextSort(desc('company'), 'salary')).toEqual(asc('salary'));
  });
});

describe('salaryAmount', () => {
  it('reads the first number, k as thousands', () => {
    expect(salaryAmount('40–45 k€')).toBe(40_000);
    expect(salaryAmount('42k')).toBe(42_000);
    expect(salaryAmount('600 €/day')).toBe(600);
    expect(salaryAmount('52 000 €')).toBe(52_000);
    expect(salaryAmount('3,5 k€')).toBe(3500);
    expect(salaryAmount('to discuss')).toBeUndefined();
  });
});

describe('sortRows', () => {
  it('keeps the default order without a sort', () => {
    const rows = [row('B'), row('A')];
    expect(sortRows(rows, null, 'en')).toBe(rows);
  });

  it('sorts text ignoring accents and case, numbers naturally', () => {
    const rows = [row('océane'), row('Brume'), row('Atlantis'), row('Lot 10'), row('Lot 2')];
    expect(names(sortRows(rows, asc('company'), 'fr'))).toEqual(['Atlantis', 'Brume', 'Lot 2', 'Lot 10', 'océane']);
    expect(names(sortRows(rows, desc('company'), 'fr'))).toEqual(['océane', 'Lot 10', 'Lot 2', 'Brume', 'Atlantis']);
  });

  it('sorts statuses in pipeline order', () => {
    const rows = [row('A', { status: 'offer' }), row('B', { status: 'saved' }), row('C', { status: 'interview' })];
    expect(names(sortRows(rows, asc('status'), 'en'))).toEqual(['B', 'C', 'A']);
  });

  it('sorts salaries by amount and dates chronologically', () => {
    const rows = [
      row('A', { salary: '600 €/day', appliedAt: '2026-12-03' }),
      row('B', { salary: '45 k€', appliedAt: '2026-11-28' }),
      row('C', { salary: '40–45 k€', appliedAt: '2026-12-10' }),
    ];
    expect(names(sortRows(rows, desc('salary'), 'en'))).toEqual(['B', 'C', 'A']);
    expect(names(sortRows(rows, asc('appliedAt'), 'en'))).toEqual(['B', 'A', 'C']);
  });

  it('puts missing values, then unreadable rows, last in both directions', () => {
    const rows = [unreadable, row('A'), row('B', { location: 'Nantes' }), row('C', { location: 'Angers' })];
    expect(names(sortRows(rows, asc('location'), 'en'))).toEqual(['C', 'B', 'A', 'unreadable']);
    expect(names(sortRows(rows, desc('location'), 'en'))).toEqual(['B', 'C', 'A', 'unreadable']);
  });

  it('keeps the default order between equal values', () => {
    const rows = [row('A', { status: 'applied' }), row('B', { status: 'applied' }), row('C', { status: 'saved' })];
    expect(names(sortRows(rows, desc('status'), 'en'))).toEqual(['A', 'B', 'C']);
  });
});
