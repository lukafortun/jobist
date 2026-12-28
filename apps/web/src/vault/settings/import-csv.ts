import { contentProblem, normalizeUrl } from '@jobist/crypto';
import type { PartialMessages } from '@jobist/i18n';
import { APPLICATION_CONTENT_VERSION, APPLICATION_STATUSES, type ApplicationContent, type ApplicationStatus } from '@jobist/shared';
import { LOCALES, MESSAGES, type Messages } from '../../i18n/config';
import { CSV_COLUMNS, type CsvColumn } from './csv';

/** The file is not an export of Jobist: its company, position and status columns were not found. */
export class NotAnExportError extends Error {
  constructor() {
    super('not_an_export');
  }
}

export interface ParsedImport {
  contents: ApplicationContent[];
  /** Rows that make no valid application, numbered as in a spreadsheet (the header is row 1). */
  invalidRows: number[];
}

/** The text of a file: UTF-8, or what Excel for Windows writes when it saves a plain CSV. */
export const decodeCsv = (bytes: ArrayBuffer): string => {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
};

/** The cells of a CSV text, quoted or not. */
const parseRows = (text: string, separator: string): string[][] => {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  const endCell = () => {
    row.push(cell);
    cell = '';
  };
  const endRow = () => {
    endCell();
    rows.push(row);
    row = [];
  };
  for (let i = 0; i < text.length; i++) {
    const char = text.charAt(i);
    if (quoted) {
      if (char !== '"') cell += char;
      else if (text.charAt(i + 1) === '"') {
        cell += '"';
        i++;
      } else quoted = false;
    } else if (char === '"' && cell === '') quoted = true;
    else if (char === separator) endCell();
    else if (char === '\n' || char === '\r') {
      if (char === '\r' && text.charAt(i + 1) === '\n') i++;
      endRow();
    } else cell += char;
  }
  if (cell !== '' || row.length > 0) endRow();
  return rows;
};

const normalize = (label: string) => label.trim().toLowerCase();

/** Where each column is, if the header is the one an export has in some language. */
const findColumns = (header: string[]) => {
  const labels = header.map(normalize);
  for (const locale of LOCALES) {
    const messages: PartialMessages<Messages> = MESSAGES[locale];
    const columns = new Map<CsvColumn, number>();
    for (const column of CSV_COLUMNS) {
      const index = labels.indexOf(normalize(messages.applications?.form?.[column] ?? ''));
      if (index >= 0) columns.set(column, index);
    }
    if (columns.has('company') && columns.has('position') && columns.has('status')) return { columns, locale };
  }
  return null;
};

/** Labels of the first versions that have changed since: their exports must still be read. */
const OLD_STATUSES = new Map<string, ApplicationStatus>([
  ['postulé', 'applied'],
  ['refusé', 'rejected'],
]);

const statusOf = (label: string): ApplicationStatus | undefined =>
  APPLICATION_STATUSES.find((status) =>
    LOCALES.some((locale) => {
      const messages: PartialMessages<Messages> = MESSAGES[locale];
      return normalize(messages.applications?.status?.[status] ?? '') === normalize(label);
    }),
  ) ?? OLD_STATUSES.get(normalize(label));

/** Export dates are YYYY-MM-DD. A spreadsheet in French saves them back as DD/MM/YYYY. */
const dateOf = (value: string, locale: string) => {
  const french = locale === 'fr' ? /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(value.trim()) : null;
  if (!french) return value.trim();
  const [, day = '', month = '', year = ''] = french;
  return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
};

/** Undoes the apostrophe the export adds before what a spreadsheet would take for a formula. */
const unprotect = (value: string) => (/^'[=+\-@\t\r]/.test(value) ? value.slice(1) : value);

/**
 * Reads back a file made by `toCsv`, in any language of the app, even saved again by a spreadsheet.
 *
 * @throws {@link NotAnExportError} if it is something else.
 */
export const parseImport = (text: string): ParsedImport => {
  const body = text.replace(/^\uFEFF/, '');
  for (const separator of [';', ',', '\t']) {
    const [header = [], ...rows] = parseRows(body, separator);
    const found = findColumns(header);
    if (!found) continue;

    const contents: ApplicationContent[] = [];
    const invalidRows: number[] = [];
    rows.forEach((row, i) => {
      if (row.every((cell) => cell.trim() === '')) return;
      const fields: Partial<Record<CsvColumn, string>> = {};
      for (const [column, index] of found.columns) {
        const value = unprotect(row[index] ?? '');
        if (value.trim() !== '') fields[column] = value;
      }
      if (fields.status !== undefined) fields.status = statusOf(fields.status) ?? '';
      if (fields.appliedAt !== undefined) fields.appliedAt = dateOf(fields.appliedAt, found.locale);
      const content = { v: APPLICATION_CONTENT_VERSION, ...fields } as ApplicationContent;
      const valid = contentProblem(content) === null && (content.url === undefined || URL.canParse(content.url));
      if (valid) contents.push(content);
      else invalidRows.push(i + 2);
    });
    return { contents, invalidRows };
  }
  throw new NotAnExportError();
};

const urlOf = ({ url }: ApplicationContent) => (url !== undefined && URL.canParse(url) ? normalizeUrl(url) : '');
const samePosting = (content: ApplicationContent) =>
  JSON.stringify([urlOf(content), normalize(content.company), normalize(content.position)]);
const sameState = (content: ApplicationContent) =>
  JSON.stringify([samePosting(content), content.status, content.appliedAt ?? '']);

/**
 * The applications of a file that the vault lacks. One already there is left out even if its status changed since the
 * export: the vault's version wins. Counted one by one: a job applied to twice is only complete with both.
 */
export const missingFrom = (vault: ApplicationContent[], imported: ApplicationContent[]): ApplicationContent[] => {
  let missing = imported;
  const left = [...vault];
  // The exact ones first, so that of two applications for a same job, the right one is found missing.
  for (const key of [sameState, samePosting]) {
    missing = missing.filter((content) => {
      const index = left.findIndex((other) => key(other) === key(content));
      if (index >= 0) left.splice(index, 1);
      return index < 0;
    });
  }
  return missing;
};
