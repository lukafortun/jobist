import type { ApplicationKeys } from '@jobist/crypto';
import { useRef, useState } from 'react';
import { useI18n } from '../../i18n';
import type { ApplicationRow } from '../../lib/applications';
import type { Session } from '../../lib/auth';
import { decodeCsv, missingFrom, parseImport } from './import-csv';
import { ImportDialog, type ImportPlan } from './ImportDialog';
import { Row } from './Row';

/** What importing needs from the vault. */
export interface ImportAccess {
  session: Session;
  keys: ApplicationKeys;
  onImported: (row: ApplicationRow) => void;
}

/** Picks a file made by the export. It is read here, in the browser: only encrypted applications are sent. */
export function ImportRow({ rows, access }: { rows: ApplicationRow[] | null; access: ImportAccess | null }) {
  const { t } = useI18n();
  const input = useRef<HTMLInputElement>(null);
  const [plan, setPlan] = useState<ImportPlan | null>(null);
  const [unreadable, setUnreadable] = useState(false);
  const ready = rows !== null && access !== null;

  const read = async (file: File) => {
    setUnreadable(false);
    try {
      const { contents, invalidRows } = parseImport(decodeCsv(await file.arrayBuffer()));
      const vault = (rows ?? []).flatMap(({ content }) => (content ? [content] : []));
      const missing = missingFrom(vault, contents);
      setPlan({ missing, known: contents.length - missing.length, invalidRows });
    } catch {
      setUnreadable(true);
    }
  };

  return (
    <>
      <Row label={t('settings.import.label')} hint={t('settings.import.hint')}>
        <button type="button" className="btn btn-secondary" disabled={!ready} onClick={() => input.current?.click()}>
          {t('settings.import.open')}
        </button>
        <input
          ref={input}
          type="file"
          accept=".csv,text/csv"
          hidden
          aria-label={t('settings.import.label')}
          onChange={(e) => {
            const file = e.target.files?.[0];
            // So that picking the same file again is a change too.
            e.target.value = '';
            if (file) void read(file);
          }}
        />
      </Row>
      {unreadable && (
        <p role="alert" className="alert">
          {t('settings.import.notAnExport')}
        </p>
      )}
      {plan && access && (
        <ImportDialog
          plan={plan}
          {...access}
          onClose={() => {
            setPlan(null);
          }}
        />
      )}
    </>
  );
}
