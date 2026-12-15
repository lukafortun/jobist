import type { ApplicationContent, ApplicationStatus } from '@jobist/shared';
import { Banknote, CalendarDays, MapPin } from 'lucide-react';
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
  const { t } = useI18n();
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
            <Facts content={content} />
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

/** The other facts, those that are known: an icon to tell them apart at a glance, its label for screen readers. */
function Facts({ content: { location, salary, appliedAt } }: { content: ApplicationContent }) {
  const { t, formatDate } = useI18n();
  // A calendar date (YYYY-MM-DD), read as UTC so it shows the same day in every time zone.
  const date = appliedAt && formatDate(appliedAt, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  const facts = [
    { name: 'location', Icon: MapPin, value: location },
    { name: 'salary', Icon: Banknote, value: salary },
    { name: 'appliedAt', Icon: CalendarDays, value: date },
  ] as const;
  const known = facts.filter(({ value }) => value);
  if (known.length === 0) return null;
  return (
    <dl className="application-card-facts">
      {known.map(({ name, Icon, value }) => (
        <div key={name} data-fact={name}>
          <dt>
            <Icon size={15} />
            <span className="sr-only">{t(`applications.columns.${name}`)}</span>
          </dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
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
