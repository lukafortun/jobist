import type { ApplicationContent } from '@jobist/shared';

/** Columns of the export: everything the user typed, in the order of the form. Read back by import-csv.ts. */
export const CSV_COLUMNS = ['company', 'position', 'status', 'appliedAt', 'location', 'salary', 'url', 'description', 'notes'] as const;
export type CsvColumn = (typeof CSV_COLUMNS)[number];

/**
 * One cell. A text starting like a formula (=, +, -, @) gets an apostrophe: postings come from other people's sites,
 * and a spreadsheet would run it.
 */
const cell = (value: string) => {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replaceAll('"', '""')}"`;
};

/**
 * The applications as a CSV file that spreadsheets open directly: UTF-8 with its mark (Excel needs it for accents),
 * and the separator their language expects (a semicolon in French, where the comma is for decimals).
 */
export const toCsv = (
  contents: ApplicationContent[],
  { separator, label, status }: { separator: string; label: (column: CsvColumn) => string; status: (content: ApplicationContent) => string },
): string => {
  const lines = [
    CSV_COLUMNS.map(label),
    ...contents.map((content) => CSV_COLUMNS.map((column) => (column === 'status' ? status(content) : (content[column] ?? '')))),
  ];
  return `\uFEFF${lines.map((line) => line.map(cell).join(separator)).join('\r\n')}\r\n`;
};
