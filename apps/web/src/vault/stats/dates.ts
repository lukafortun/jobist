/**
 * Calendar dates as day numbers (days since 1970-01-01), so that counting days is a subtraction: no time, no time zone,
 * no daylight saving.
 */
const DAY_MS = 86_400_000;

/** Day number of a `YYYY-MM-DD` date. */
export const dayOf = (date: string): number => Math.round(Date.parse(`${date}T00:00:00Z`) / DAY_MS);

/** A day number as a Date, at midnight UTC: format it with `timeZone: 'UTC'`. */
export const dateOf = (day: number): Date => new Date(day * DAY_MS);

/** The Monday of a day's week. 1970-01-01 was a Thursday. */
export const weekStart = (day: number): number => day - ((((day + 3) % 7) + 7) % 7);

/** The first day of a day's month, or of the month `offset` months later. */
export const monthStart = (day: number, offset = 0): number => {
  const date = dateOf(day);
  return Math.round(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + offset, 1) / DAY_MS);
};
