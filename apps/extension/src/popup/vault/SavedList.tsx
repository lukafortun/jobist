import type { DecryptedRow } from '@jobist/client';
import { useI18n } from '../../i18n';
import { SavedApplication } from './SavedApplication';

interface Props {
  saved: DecryptedRow[];
  /** One was just saved from this popup: says so, rather than that the page was already there. */
  justSaved: boolean;
  onUpdated: (row: DecryptedRow) => void;
}

/** The applications already saved for the current page. */
export function SavedList({ saved, justSaved, onUpdated }: Props) {
  const { t } = useI18n();
  return (
    <div className="saved stack">
      <p role="status" className="saved-label">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M20 6 9 17l-5-5" />
        </svg>
        {t(justSaved ? 'save.done' : 'vault.alreadySaved')}
      </p>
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
