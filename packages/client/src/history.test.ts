import type { ApplicationContent } from '@jobist/shared';
import { describe, expect, it } from 'vitest';
import { recordStatus, startHistory, today } from './history';

const content = (fields: Partial<ApplicationContent> = {}): ApplicationContent => ({
  v: 1,
  company: 'Acme',
  position: 'Dev',
  status: 'applied',
  ...fields,
});

/** Goes through statuses, one per day from 2026-12-01. */
const follow = (start: ApplicationContent, ...statuses: ApplicationContent['status'][]) =>
  statuses.reduce((previous, status, i) => recordStatus(previous, { ...previous, status }, `2026-12-0${String(i + 1)}`), start)
    .statusHistory;

describe('startHistory', () => {
  it('dates what just happened, and nothing else', () => {
    const start = (fields: Partial<ApplicationContent>) => startHistory(content(fields), '2026-12-10').statusHistory;
    expect(start({ status: 'saved' })).toEqual([{ status: 'saved', date: '2026-12-10' }]);
    expect(start({})).toEqual([{ status: 'applied', date: '2026-12-10' }]);
    expect(start({ appliedAt: '2026-12-01' })).toEqual([{ status: 'applied', date: '2026-12-01' }]);
    expect(start({ status: 'rejected', appliedAt: '2026-12-01' })).toEqual([{ status: 'rejected' }]);
  });
});

describe('recordStatus', () => {
  it('adds each change with its date', () => {
    expect(follow(startHistory(content(), '2026-11-30'), 'interview', 'rejected')).toEqual([
      { status: 'applied', date: '2026-11-30' },
      { status: 'interview', date: '2026-12-01' },
      { status: 'rejected', date: '2026-12-02' },
    ]);
  });

  it('keeps the previous status, undated, of an application without a history', () => {
    expect(follow(content({ status: 'interview' }), 'rejected')).toEqual([
      { status: 'interview' },
      { status: 'rejected', date: '2026-12-01' },
    ]);
  });

  it('forgets a status set by mistake', () => {
    const start = startHistory(content(), '2026-11-30');
    expect(follow(start, 'interview', 'applied')).toEqual([{ status: 'applied', date: '2026-11-30' }]);
    expect(follow(start, 'rejected', 'interview')).toEqual([
      { status: 'applied', date: '2026-11-30' },
      { status: 'interview', date: '2026-12-02' },
    ]);
    expect(follow(start, 'rejected', 'withdrawn')?.map(({ status }) => status)).toEqual(['applied', 'withdrawn']);
  });

  it('leaves the history alone when the status does not change', () => {
    const previous = content();
    const next = { ...previous, notes: 'Call back' };
    expect(recordStatus(previous, next)).toBe(next);
  });
});

describe('today', () => {
  it('is the local date', () => {
    expect(today(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
  });
});
