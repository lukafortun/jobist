import type { ApplicationContent, ApplicationStatus } from '@jobist/shared';
import { useI18n } from '../i18n';
import type { ApplicationRow } from '../lib/applications';
import type { Sort } from './sort';
import { StatusSelect } from './StatusSelect';

/** The applications on a small screen, one card each, instead of the table. */
export function ApplicationCards({
  rows,
  savingStatus,
  onOpen,
  onStatusChange,
}: {
  rows: ApplicationRow[];
  savingStatus: string | null;
  onOpen: (id: string) => void;
  onStatusChange: (row: ApplicationRow & { content: ApplicationContent }, status: ApplicationStatus) => void;
}) {
  const { t, formatDate } = useI18n();
  return (
    <ul className="application-cards">
      {rows.map(({ application, content }) =>
        content ? (
          <li key={application.id} className="application-card">
            {/* Its clickable area covers the whole card, under the status (vault.css). */}
            <button
              type="button"
              aria-haspopup="dialog"
              onClick={() => {
                onOpen(application.id);
              }}
            >
              <strong>{content.company}</strong> <span>{content.position}</span>
            </button>
            <StatusSelect
              content={content}
              saving={savingStatus === application.id}
              onChange={(status) => {
                onStatusChange({ application, content }, status);
              }}
            />
            <Facts
              facts={[
                content.location,
                content.salary,
                content.appliedAt && formatDate(content.appliedAt, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }),
              ]}
            />
          </li>
        ) : (
          <li key={application.id} className="application-card vault-undecryptable">
            {t('applications.undecryptable')}
          </li>
        ),
      )}
    </ul>
  );
}

/** Short facts on one line, those that are known. */
function Facts({ facts }: { facts: (string | undefined)[] }) {
  const known = facts.filter(Boolean);
  return known.length > 0 ? <p className="application-card-facts">{known.join(' · ')}</p> : null;
}

/** Orders offered without the table's headers: the useful ways round of the useful columns. */
const SORTS = {
  updated: null,
  appliedAt: { column: 'appliedAt', direction: 'descending' },
  company: { column: 'company', direction: 'ascending' },
  status: { column: 'status', direction: 'ascending' },
  salary: { column: 'salary', direction: 'descending' },
} as const satisfies Record<string, Sort | null>;
type SortName = keyof typeof SORTS;

/** Picks the order of the cards: the table is sorted by its headers, which they do not have. */
export function SortSelect({ sort, onSort }: { sort: Sort | null; onSort: (sort: Sort | null) => void }) {
  const { t } = useI18n();
  const names = Object.keys(SORTS) as SortName[];
  return (
    <label className="application-sort">
      {t('applications.sort.label')}
      <select
        value={names.find((name) => SORTS[name]?.column === sort?.column) ?? 'updated'}
        onChange={(e) => {
          onSort(SORTS[e.target.value as SortName]);
        }}
      >
        {names.map((name) => (
          <option key={name} value={name}>
            {t(`applications.sort.${name}`)}
          </option>
        ))}
      </select>
    </label>
  );
}
