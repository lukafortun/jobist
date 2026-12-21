import type { DecryptedRow } from '@jobist/client';
import { useI18n } from '../../i18n';
import { SavedApplication } from './SavedApplication';

/** The applications already saved for the current page. */
export function SavedList({ saved, onUpdated }: { saved: DecryptedRow[]; onUpdated: (row: DecryptedRow) => void }) {
  const { t } = useI18n();
  return (
    <div className="saved stack">
      <strong role="status">{t('vault.alreadySaved')}</strong>
      <ul>
        {saved.map((row) => (
          <li key={row.application.id}>
            <SavedApplication row={row} onUpdated={onUpdated} />
          </li>
        ))}
      </ul>
    </div>
  );
}
