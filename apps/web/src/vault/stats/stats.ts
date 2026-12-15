/** Statistics of the applications, computed in the browser: only it can read them. */
import { today, type ApplicationRow } from '@jobist/client';
import type { ApplicationContent, ApplicationStatus } from '@jobist/shared';
import { dayOf, monthStart, weekStart } from './dates';
import { sourceOf } from './sources';

/** Periods offered, in days; null: everything. */
export const PERIODS = [30, 90, null] as const;
export type Period = (typeof PERIODS)[number];

/** Statuses of an application that was sent, in the order they are shown. */
export const SENT_STATUSES = ['applied', 'interview', 'offer', 'accepted', 'rejected', 'withdrawn'] as const;
export type SentStatus = (typeof SENT_STATUSES)[number];

const RESPONSES: readonly ApplicationStatus[] = ['interview', 'offer', 'accepted', 'rejected'];
const INTERVIEWS: readonly ApplicationStatus[] = ['interview', 'offer', 'accepted'];
const OFFERS: readonly ApplicationStatus[] = ['offer', 'accepted'];

/** Longest range shown by week; beyond, by month. */
const MAX_WEEKS = 14;
const MAX_MONTHS = 12;
const MAX_SOURCES = 5;

/** An application that was sent, reduced to what the statistics need. */
interface Sent {
  status: SentStatus;
  day: number;
  /** Every status it went through, the current one included. */
  reached: ReadonlySet<ApplicationStatus>;
  /** Days between sending it and the first response; null when either date is not known. */
  responseDays: number | null;
  source: string | null;
}

/** A column of the timeline: the applications sent from day `from` to day `to`, both included. */
export interface Bucket {
  from: number;
  to: number;
  count: number;
}

/** A source: a site, postings without a URL (`none`), or the sites after the first ones put together (`others`). */
export type Source = { count: number } & ({ kind: 'site'; name: string } | { kind: 'none' } | { kind: 'others' });

export interface Stats {
  sent: number;
  /** Difference with the period of the same length just before; null for all time. */
  change: number | null;
  responses: number;
  interviews: number;
  offers: number;
  /** Days to the first response, over the applications where both dates are known. */
  responseTime: { average: number; median: number; count: number } | null;
  timeline: { unit: 'week' | 'month'; buckets: Bucket[] };
  statuses: { status: SentStatus; count: number }[];
  sources: Source[];
}

/** An application without a response for this many days may need a follow-up. */
export const WAITING_DAYS = 14;

/** An application still without a response. */
export interface WaitingApplication {
  id: string;
  company: string;
  position: string;
  /** Day it was sent, and days since. */
  day: number;
  days: number;
}

/** Day of a timestamp, in the user's time zone. */
const localDay = (timestamp: string) => dayOf(today(new Date(timestamp)));

const toSent = (content: ApplicationContent, createdAt: string, now: number): Sent | null => {
  const { status, statusHistory = [], appliedAt, url } = content;
  if (status === 'saved') return null;
  const reached = new Set([...statusHistory.map((change) => change.status), status]);
  // Withdrawn straight from the saved postings: never sent.
  const neverSent = [...reached].every((s) => s === 'saved' || s === 'withdrawn');
  if (status === 'withdrawn' && neverSent && appliedAt === undefined && reached.has('saved')) return null;

  const sentDate = appliedAt ?? statusHistory.find((change) => change.status === 'applied')?.date;
  const sentDay = sentDate === undefined ? null : dayOf(sentDate);
  // Without a date, the day it was added to Jobist is the best guess. A date in the future is a typo: today.
  const day = Math.min(sentDay ?? localDay(createdAt), now);

  // The first response must be dated: a later one would make the wait look longer than it was.
  const response = statusHistory.find((change) => RESPONSES.includes(change.status))?.date;
  const wait = sentDay === null || response === undefined ? null : dayOf(response) - sentDay;
  return { status, day, reached, responseDays: wait !== null && wait >= 0 ? wait : null, source: sourceOf(url) };
};

const countReached = (sent: Sent[], statuses: readonly ApplicationStatus[]) =>
  sent.filter(({ reached }) => statuses.some((status) => reached.has(status))).length;

const responseTime = (sent: Sent[]): Stats['responseTime'] => {
  const days = sent.flatMap(({ responseDays }) => (responseDays === null ? [] : [responseDays])).sort((a, b) => a - b);
  if (days.length === 0) return null;
  const at = (index: number) => days[index] ?? 0;
  const middle = Math.floor(days.length / 2);
  return {
    average: days.reduce((sum, n) => sum + n, 0) / days.length,
    median: days.length % 2 === 1 ? at(middle) : (at(middle - 1) + at(middle)) / 2,
    count: days.length,
  };
};

const timeline = (sent: Sent[], from: number, now: number): Stats['timeline'] => {
  const unit = (weekStart(now) - weekStart(from)) / 7 < MAX_WEEKS ? 'week' : 'month';
  const starts: number[] = [];
  if (unit === 'week') {
    for (let start = weekStart(from); start <= now; start += 7) starts.push(start);
  } else {
    for (let offset = 1 - MAX_MONTHS; offset <= 0; offset += 1) {
      // Not before the first application's month.
      if (monthStart(now, offset) >= monthStart(from)) starts.push(monthStart(now, offset));
    }
  }
  const buckets = starts.map((start, i) => {
    const next = starts[i + 1];
    const bucket = { from: Math.max(start, from), to: next === undefined ? now : next - 1 };
    return { ...bucket, count: sent.filter(({ day }) => day >= bucket.from && day <= bucket.to).length };
  });
  return { unit, buckets };
};

const sources = (sent: Sent[]): Source[] => {
  const counts = new Map<string | null, number>();
  for (const { source } of sent) counts.set(source, (counts.get(source) ?? 0) + 1);
  const none = counts.get(null) ?? 0;
  counts.delete(null);
  const sites = [...counts].sort(([a, n], [b, m]) => m - n || String(a).localeCompare(String(b)));
  // One site left over takes the same room as "others".
  const shown = sites.length === MAX_SOURCES + 1 ? sites.length : MAX_SOURCES;
  const others = sites.slice(shown).reduce((sum, [, count]) => sum + count, 0);
  return [
    ...sites.slice(0, shown).map(([name, count]): Source => ({ kind: 'site', name: name ?? '', count })),
    ...(others > 0 ? [{ kind: 'others', count: others } satisfies Source] : []),
    ...(none > 0 ? [{ kind: 'none', count: none } satisfies Source] : []),
  ];
};

/**
 * The applications sent at least WAITING_DAYS ago and still without a response, whatever the period shown. The most
 * recent first: those still worth a follow-up, before the ones that will likely never be answered.
 */
export const findWaiting = (rows: ApplicationRow[], date = new Date()): WaitingApplication[] => {
  const now = dayOf(today(date));
  return rows
    .flatMap(({ application, content }) => {
      const sent = content?.status === 'applied' ? toSent(content, application.createdAt, now) : null;
      if (!content || !sent || now - sent.day < WAITING_DAYS) return [];
      const { company, position } = content;
      return [{ id: application.id, company, position, day: sent.day, days: now - sent.day }];
    })
    .sort((a, b) => a.days - b.days);
};

/** Statistics of the applications sent during the last `period` days. Those that cannot be decrypted are left out. */
export const computeStats = (rows: ApplicationRow[], period: Period, date = new Date()): Stats => {
  const now = dayOf(today(date));
  const all = rows.flatMap(({ application, content }) => {
    const sent = content && toSent(content, application.createdAt, now);
    return sent ? [sent] : [];
  });
  const from = period === null ? all.reduce((min, { day }) => Math.min(min, day), now) : now - period + 1;
  const sent = all.filter(({ day }) => day >= from);
  return {
    sent: sent.length,
    change: period === null ? null : sent.length - all.filter(({ day }) => day < from && day >= from - period).length,
    responses: countReached(sent, RESPONSES),
    interviews: countReached(sent, INTERVIEWS),
    offers: countReached(sent, OFFERS),
    responseTime: responseTime(sent),
    timeline: timeline(sent, from, now),
    statuses: SENT_STATUSES.map((status) => ({ status, count: sent.filter((s) => s.status === status).length })).filter(
      ({ count }) => count > 0,
    ),
    sources: sources(sent),
  };
};
