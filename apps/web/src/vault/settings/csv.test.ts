import type { ApplicationContent } from '@jobist/shared';
import { expect, it } from 'vitest';
import { toCsv } from './csv';

const content = (fields: Partial<ApplicationContent>): ApplicationContent => ({ v: 1, company: 'Acme', position: 'Dev', status: 'applied', ...fields });

const rows = (...contents: ApplicationContent[]) =>
  toCsv(contents, { separator: ';', label: (column) => column.toUpperCase(), status: ({ status }) => `<${status}>` })
    .split('\r\n')
    .slice(1, -1);

it('writes a header, then a line per application, with every field', () => {
  const csv = toCsv([content({ location: 'Lyon' })], { separator: ';', label: (c) => c, status: ({ status }) => status });
  expect(csv.charCodeAt(0)).toBe(0xfeff);
  expect(csv.slice(1)).toBe(
    '"company";"position";"status";"appliedAt";"location";"salary";"url";"description";"notes"\r\n"Acme";"Dev";"applied";"";"Lyon";"";"";"";""\r\n',
  );
});

it('keeps quotes, separators and line breaks inside their cell', () => {
  expect(rows(content({ company: 'A "B"; C', description: 'one\ntwo' }))[0]).toBe('"A ""B""; C";"Dev";"<applied>";"";"";"";"";"one\ntwo";""');
});

it('does not let a posting run a formula in the spreadsheet', () => {
  const [line] = rows(content({ company: '=HYPERLINK("http://evil.test")', position: '@dev', salary: '+5%', notes: '- call back' }));
  expect(line).toContain(`"'=HYPERLINK(""http://evil.test"")"`);
  expect(line).toContain(`"'@dev"`);
  expect(line).toContain(`"'+5%"`);
  expect(line).toContain(`"'- call back"`);
});
