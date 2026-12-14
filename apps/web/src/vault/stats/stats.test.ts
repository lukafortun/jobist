import type { ApplicationRow } from '@jobist/client';
import type { ApplicationContent } from '@jobist/shared';
import { describe, expect, it } from 'vitest';
import { dateOf, dayOf, monthStart, weekStart } from './dates';
import { sourceOf } from './sources';
import { computeStats } from './stats';

const NOW = new Date(2026, 11, 14, 12); // a Monday

const row = (content: Partial<ApplicationContent> | null, createdAt = '2026-12-10T12:00:00Z'): ApplicationRow => ({
  application: { id: '', keyVersion: 1, ciphertext: '', iv: '', urlIndex: null, revision: 1, createdAt, updatedAt: createdAt },
  content: content && { v: 1, company: 'Acme', position: 'Dev', status: 'applied', ...content },
});

const iso = (day: number) => dateOf(day).toISOString().slice(0, 10);

describe('dates', () => {
  it('finds the start of the week and of the month', () => {
    expect(iso(weekStart(dayOf('2026-12-14')))).toBe('2026-12-14');
    expect(iso(weekStart(dayOf('2026-12-13')))).toBe('2026-12-07');
    expect(iso(monthStart(dayOf('2026-12-14')))).toBe('2026-12-01');
    expect(iso(monthStart(dayOf('2026-01-31'), -1))).toBe('2025-12-01');
  });
});

describe('sourceOf', () => {
  it('names the known sites, and gives the domain of the others', () => {
    expect(sourceOf('https://fr.indeed.com/viewjob?jk=1')).toBe('Indeed');
    expect(sourceOf('https://www.welcometothejungle.com/fr/jobs/1')).toBe('Welcome to the Jungle');
    expect(sourceOf('https://www.acme.com/careers')).toBe('acme.com');
    expect(sourceOf('https://notlinkedin.com/')).toBe('notlinkedin.com');
    expect(sourceOf(undefined)).toBeNull();
  });
});

describe('computeStats', () => {
  it('counts what was sent in the period, and compares it with the one before', () => {
    const rows = [
      row({ appliedAt: '2026-12-14' }),
      row({ appliedAt: '2026-11-15' }), // first of the 30 days
      row({ appliedAt: '2026-11-14' }), // last of the 30 before
      row({ status: 'saved' }),
      row(null),
    ];
    expect(computeStats(rows, 30, NOW)).toMatchObject({ sent: 2, change: 1 });
    expect(computeStats(rows, null, NOW)).toMatchObject({ sent: 3, change: null });
  });

  it('dates an application by what it knows best', () => {
    const sentOn = (content: Partial<ApplicationContent>) =>
      computeStats([row(content, '2026-12-01T12:00:00Z')], null, NOW).timeline.buckets.find(({ count }) => count === 1)?.from;
    const history = [{ status: 'saved' as const, date: '2026-12-01' }, { status: 'applied' as const, date: '2026-12-09' }];
    expect(sentOn({ appliedAt: '2026-12-03', statusHistory: history })).toBe(dayOf('2026-12-03'));
    expect(sentOn({ statusHistory: history })).toBe(dayOf('2026-12-09'));
    expect(sentOn({})).toBe(dayOf('2026-12-01'));
    expect(sentOn({ appliedAt: '2062-12-03' })).toBe(dayOf('2026-12-14'));
  });

  it('leaves out postings withdrawn without applying', () => {
    const saved = { status: 'saved' as const };
    const withdrawn = { status: 'withdrawn' as const };
    const rows = [
      row({ ...withdrawn, statusHistory: [saved, withdrawn] }),
      row({ ...withdrawn, statusHistory: [saved, { status: 'applied' }, withdrawn] }),
      row(withdrawn), // no history: assumed sent
    ];
    expect(computeStats(rows, 30, NOW).sent).toBe(2);
  });

  it('remembers the interview of an application refused since', () => {
    const rows = [
      row({ status: 'rejected', statusHistory: [{ status: 'applied' }, { status: 'interview' }, { status: 'rejected' }] }),
      row({ status: 'rejected' }),
      row({ status: 'accepted' }),
      row({}),
    ];
    expect(computeStats(rows, 30, NOW)).toMatchObject({ sent: 4, responses: 3, interviews: 2, offers: 1 });
  });

  it('measures the time to the first response, when both dates are known', () => {
    const answered = (days: number) =>
      row({
        status: 'rejected',
        appliedAt: '2026-12-01',
        statusHistory: [{ status: 'applied' }, { status: 'interview', date: iso(dayOf('2026-12-01') + days) }, { status: 'rejected', date: '2026-12-14' }],
      });
    const undated = row({
      status: 'rejected',
      appliedAt: '2026-12-01',
      statusHistory: [{ status: 'interview' }, { status: 'rejected', date: '2026-12-14' }],
    });
    expect(computeStats([answered(2), answered(3), answered(10), undated], 30, NOW).responseTime).toEqual({ average: 5, median: 3, count: 3 });
    expect(computeStats([undated, row({})], 30, NOW).responseTime).toBeNull();
  });

  it('shows weeks, then months for a longer range, and counts every application of the range once', () => {
    const rows = [row({ appliedAt: '2026-12-14' }), row({ appliedAt: '2026-12-13' }), row({ appliedAt: '2026-11-15' })];
    const weeks = computeStats(rows, 30, NOW).timeline;
    expect(weeks.unit).toBe('week');
    expect(weeks.buckets.map(({ count }) => count)).toEqual([1, 0, 0, 0, 1, 1]);
    expect(iso(weeks.buckets[0]!.from)).toBe('2026-11-15');

    const months = computeStats([...rows, row({ appliedAt: '2026-06-20' })], null, NOW).timeline;
    expect(months.unit).toBe('month');
    expect(months.buckets.map(({ count }) => count)).toEqual([1, 0, 0, 0, 0, 1, 2]);
    expect(computeStats(rows, 90, NOW).timeline.unit).toBe('week');
  });

  it('ranks the sources, and groups the last ones', () => {
    const from = (host: string, count: number) => Array.from({ length: count }, () => row({ url: `https://${host}/1` }));
    const rows = [...from('a.fr', 1), ...from('linkedin.com', 4), ...['b.fr', 'c.fr', 'd.fr', 'e.fr', 'f.fr'].flatMap((h) => from(h, 2)), row({})];
    const { sources } = computeStats(rows, 30, NOW);
    expect(sources[0]).toEqual({ kind: 'site', name: 'LinkedIn', count: 4 });
    expect(sources.slice(5)).toEqual([{ kind: 'others', count: 3 }, { kind: 'none', count: 1 }]);
    expect(sources.reduce((sum, { count }) => sum + count, 0)).toBe(rows.length);
  });

  it('is empty without applications', () => {
    expect(computeStats([], null, NOW)).toMatchObject({ sent: 0, responses: 0, responseTime: null, statuses: [], sources: [] });
  });
});
