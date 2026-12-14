import type { ApplicationContent } from '@jobist/shared';
import { useI18n } from '../../i18n';

/** The applications already saved for the current page. */
export function SavedList({ saved }: { saved: ApplicationContent[] }) {
  const { t } = useI18n();
  return (
    <div className="saved" role="status">
      <strong>{t('vault.alreadySaved')}</strong>
      <ul>
        {saved.map((application, i) => (
          <li key={i}>
            {application.company} — {application.position}{' '}
            <span className="pill">{t(`statuses.${application.status}`)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
