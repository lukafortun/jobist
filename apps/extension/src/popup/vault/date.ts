/** Days are `YYYY-MM-DD`, read and written in UTC: the time zone never moves them. */
const DAY = 86_400_000;

const toIso = (time: number) => new Date(time).toISOString().slice(0, 10);

export const formatDate = (date: string, locale: string, options: Intl.DateTimeFormatOptions = { dateStyle: 'medium' }) =>
  new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' }).format(new Date(date));

export const addDays = (date: string, days: number) => toIso(Date.parse(date) + days * DAY);

/** The same day in another month, or its last day when it is shorter. */
export const addMonths = (date: string, months: number) => {
  const [year, month, day] = date.split('-').map(Number) as [number, number, number];
  const lastDay = new Date(Date.UTC(year, month + months, 0)).getUTCDate();
  return toIso(Date.UTC(year, month - 1 + months, Math.min(day, lastDay)));
};

/** Every day of the month of this date. */
export const monthDays = (date: string) => {
  const month = date.slice(0, 7);
  return Array.from({ length: 31 }, (_, i) => addDays(`${month}-01`, i)).filter((day) => day.startsWith(month));
};

/** From 0, Sunday, to 6. */
export const weekday = (date: string) => new Date(date).getUTCDay();
