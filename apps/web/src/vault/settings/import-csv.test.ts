import { APPLICATION_STATUSES, type ApplicationContent } from '@jobist/shared';
import { describe, expect, it } from 'vitest';
import { MESSAGES } from '../../i18n/config';
import { toCsv } from './csv';
import { decodeCsv, missingFrom, NotAnExportError, parseImport } from './import-csv';

const content = (fields: Partial<ApplicationContent> = {}): ApplicationContent => ({ v: 1, company: 'Acme', position: 'Dev', status: 'applied', ...fields });

const exported = (contents: ApplicationContent[], locale: 'en' | 'fr') => {
  const { form, status } = MESSAGES[locale].applications as typeof MESSAGES.en.applications;
  return toCsv(contents, { separator: locale === 'fr' ? ';' : ',', label: (c) => form[c], status: (c) => status[c.status] });
};

describe('parseImport', () => {
  it.each(['en', 'fr'] as const)('reads back everything the export writes (%s)', (locale) => {
    const contents = [
      content({
        company: '=1+1; "Acme", Inc.',
        appliedAt: '2026-12-03',
        location: 'Orléans',
        salary: '+5%',
        url: 'https://jobs.example.com/1?a=1',
        description: 'one\r\ntwo\n\n"three"',
        notes: '- call back',
      }),
      ...APPLICATION_STATUSES.map((status) => content({ status })),
    ];
    expect(parseImport(exported(contents, locale))).toEqual({ contents, invalidRows: [] });
  });

  // Files already exported have these labels: if one changes in the translations, the old one must still be read.
  it.each([
    '"Company","Position","Status","Applied on","Location","Salary","Posting URL","Job description","Notes"\r\n"Acme","Dev","Applied","2026-12-03","a","b","https://a.test","c","d"',
    '"Entreprise";"Poste";"Statut";"Date de candidature";"Localisation";"Salaire";"URL de l’annonce";"Description du poste";"Notes"\r\n"Acme";"Dev";"Postulé";"2026-12-03";"a";"b";"https://a.test";"c";"d"',
  ])('reads the files of the first versions', (csv) => {
    expect(parseImport(csv).contents).toEqual([
      content({ appliedAt: '2026-12-03', location: 'a', salary: 'b', url: 'https://a.test', description: 'c', notes: 'd' }),
    ]);
  });

  it('reads the French statuses as they were first written, and as they are now', () => {
    const statuses = (labels: string[]) =>
      parseImport(['Entreprise;Poste;Statut', ...labels.map((label) => `Acme;Dev;${label}`)].join('\n')).contents.map(({ status }) => status);
    expect(statuses(['Postulé', 'Postulée'])).toEqual(['applied', 'applied']);
    expect(statuses(['Refusé', 'Refusée'])).toEqual(['rejected', 'rejected']);
  });

  it('reads a file saved again by Excel in French', () => {
    const text = 'Entreprise;Poste;Statut;Date de candidature\r\nCafé;Dev;Postulé;03/12/2026\r\n;;;\r\n';
    const windows1252 = Uint8Array.from(text, (c) => c.charCodeAt(0));
    expect(parseImport(decodeCsv(windows1252.buffer)).contents).toEqual([content({ company: 'Café', appliedAt: '2026-12-03' })]);
  });

  it('leaves out the rows that make no application, and tells which', () => {
    const csv = [
      'Company,Position,Status,Applied on,Posting URL',
      'Acme,Dev,Applied,,',
      ',Dev,Applied,,',
      'Acme,Dev,Unknown,,',
      'Acme,Dev,Applied,yesterday,',
      'Acme,Dev,Applied,,javascript:alert(1)',
      'Acme,Dev,Applied,,https://',
      'Acme,Dev',
    ].join('\n');
    expect(parseImport(csv)).toEqual({ contents: [content()], invalidRows: [3, 4, 5, 6, 7, 8] });
  });

  it.each(['', 'hello', 'Name,Email\nAda,ada@example.com'])('refuses another file', (text) => {
    expect(() => parseImport(text)).toThrow(NotAnExportError);
  });
});

describe('missingFrom', () => {
  const url = 'https://jobs.example.com/1';

  it('leaves out what the vault has, even if it moved on since the export', () => {
    const vault = [content({ url: `${url}?utm_source=x`, status: 'interview' }), content({ company: 'Other' })];
    const added = content({ company: 'New' });
    expect(missingFrom(vault, [content({ url }), content({ company: 'other' }), added])).toEqual([added]);
  });

  it('keeps both applications of a job applied to twice', () => {
    const first = content({ url, status: 'rejected', appliedAt: '2025-01-10' });
    const second = content({ url, status: 'applied', appliedAt: '2026-12-03' });
    expect(missingFrom([], [second, first])).toEqual([second, first]);
    expect(missingFrom([first], [second, first])).toEqual([second]);
    expect(missingFrom([second], [second, first])).toEqual([first]);
    expect(missingFrom([first, second], [second, first])).toEqual([]);
  });
});
