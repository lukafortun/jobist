import { APPLICATION_STATUSES, type ApplicationContent } from '@jobist/shared';
import type { ApplicationRow } from '../lib/applications';
import { shortUrl } from './format';

export const SORTABLE_COLUMNS = ['company', 'status', 'position', 'url', 'location', 'salary', 'appliedAt'] as const;
export type SortColumn = (typeof SORTABLE_COLUMNS)[number];
export interface Sort {
  column: SortColumn;
  direction: 'ascending' | 'descending';
}

/** Next sort after a click on a column header: ascending, then descending, then back to the default order (null). */
export const nextSort = (current: Sort | null, column: SortColumn): Sort | null => {
  if (current?.column !== column) return { column, direction: 'ascending' };
  return current.direction === 'ascending' ? { column, direction: 'descending' } : null;
};

/**
 * First number of a free-text salary, `k` counting as thousands (also after a range): "40–45 k€" → 40000,
 * "52 000 €" → 52000, "600 €/day" → 600.
 */
export const salaryAmount = (salary: string): number | undefined => {
  // Thousands separators out (space, narrow or non-breaking), then: a number, maybe a range, maybe "k".
  const text = salary.replace(/(\d)[\s\u202f\u00a0](?=\d{3}\b)/g, '$1');
  const match = /(\d+(?:[.,]\d+)?)(?:\s*(?:[-–—]|à|to)\s*\d+(?:[.,]\d+)?)?\s*(k)?/i.exec(text);
  if (!match?.[1]) return undefined;
  return Number.parseFloat(match[1].replace(',', '.')) * (match[2] ? 1000 : 1);
};

/** The value a column sorts on; undefined when the application has none (always sorted last). */
const sortValue = (content: ApplicationContent, column: SortColumn): string | number | undefined => {
  switch (column) {
    case 'status':
      return APPLICATION_STATUSES.indexOf(content.status);
    case 'salary':
      return content.salary === undefined ? undefined : salaryAmount(content.salary);
    case 'url':
      return content.url === undefined ? undefined : shortUrl(content.url);
    default:
      return content[column];
  }
};

/**
 * Rows sorted on a column. Text follows the language's rules (accents and case ignored, numbers in natural order),
 * the status follows the pipeline, dates are chronological. Missing values, then undecryptable rows, come last in
 * both directions; ties keep the default order (most recently updated first).
 */
export const sortRows = (rows: ApplicationRow[], sort: Sort | null, locale: string): ApplicationRow[] => {
  if (!sort) return rows;
  const collator = new Intl.Collator(locale, { sensitivity: 'base', numeric: true });
  const sign = sort.direction === 'ascending' ? 1 : -1;
  const value = (row: ApplicationRow) => (row.content ? sortValue(row.content, sort.column) : undefined);
  return rows
    .map((row, index) => ({ row, index, value: value(row) }))
    .sort((a, b) => {
      const missingA = a.value === undefined || a.value === '';
      const missingB = b.value === undefined || b.value === '';
      if (missingA || missingB) {
        if (missingA && missingB) return Number(a.row.content === null) - Number(b.row.content === null) || a.index - b.index;
        return missingA ? 1 : -1;
      }
      const order =
        typeof a.value === 'number' && typeof b.value === 'number'
          ? a.value - b.value
          : collator.compare(String(a.value), String(b.value));
      return sign * order || a.index - b.index;
    })
    .map(({ row }) => row);
};
