import type { ApplicationContent } from '@jobist/shared';
import { STATUS_LABELS } from '../statuses';

/** The applications already saved for the current page. */
export function SavedList({ saved }: { saved: ApplicationContent[] }) {
  return (
    <div className="saved" role="status">
      <strong>Already in your vault</strong>
      <ul>
        {saved.map((application, i) => (
          <li key={i}>
            {application.company} — {application.position}{' '}
            <span className="pill">{STATUS_LABELS[application.status]}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
