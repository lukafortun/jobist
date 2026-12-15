import type { ApplicationContent, ApplicationStatus } from '@jobist/shared';

/** Today in the user's time zone, `YYYY-MM-DD`. */
export const today = (now = new Date()): string =>
  [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((n) => String(n).padStart(2, '0')).join('-');

/** How far each status is. Both ends of the road come last: they can follow any other. */
const STAGE: Record<ApplicationStatus, number> = {
  saved: 0,
  applied: 1,
  interview: 2,
  offer: 3,
  accepted: 4,
  rejected: 5,
  withdrawn: 5,
};

/** Maximum number of changes kept (@jobist/shared). */
const MAX_CHANGES = 50;

/**
 * Starts the history of a new application. The date is only known for what just happened: an application added as
 * already in interview, or refused, got there some other day.
 */
export const startHistory = (content: ApplicationContent, date = today()): ApplicationContent => {
  const { status, appliedAt } = content;
  const when = status === 'saved' ? date : status === 'applied' ? (appliedAt ?? date) : undefined;
  return { ...content, statusHistory: [{ status, ...(when && { date: when }) }] };
};

/**
 * Adds the change of status between two versions of an application to its history, if there is one. Going back
 * (interview → applied, rejected → interview) corrects a mistake: what came after is forgotten.
 */
export const recordStatus = (
  previous: ApplicationContent,
  next: ApplicationContent,
  date = today(),
): ApplicationContent => {
  if (previous.status === next.status) return next;
  // Without a history (saved by an older version), the previous status is known, but not since when.
  const history = previous.statusHistory ?? [{ status: previous.status }];
  const kept = history.filter(({ status }) => STAGE[status] < STAGE[next.status] || status === next.status);
  const known = kept.some(({ status }) => status === next.status);
  return { ...next, statusHistory: (known ? kept : [...kept, { status: next.status, date }]).slice(-MAX_CHANGES) };
};
