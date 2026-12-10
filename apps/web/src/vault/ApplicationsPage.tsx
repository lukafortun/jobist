import type { ApplicationKeys } from '@jobist/crypto';
import { APPLICATION_STATUSES, type ApplicationStatus } from '@jobist/shared';
import { useMemo, useRef, useState } from 'react';
import { useI18n } from '../i18n';
import type { ApplicationRow } from '../lib/applications';
import type { Session } from '../lib/auth';
import { AddApplicationDialog } from './AddApplicationDialog';
import { shortUrl } from './format';

/** `tracked`: applications in progress or done; `saved`: postings bookmarked, not applied to yet. */
type Scope = 'tracked' | 'saved';

/** Lowercase, without accents: "Océane" matches "oceane". */
const fold = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

/** The applications of a scope: header with search and "add", status filters, and the table. */
export function ApplicationsPage({
  scope,
  session,
  keys,
  rows,
  onAdded,
}: {
  scope: Scope;
  session: Session;
  keys: ApplicationKeys;
  rows: ApplicationRow[];
  onAdded: (row: ApplicationRow) => void;
}) {
  const { t } = useI18n();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<ApplicationStatus | null>(null);
  const [adding, setAdding] = useState(false);
  const addButton = useRef<HTMLButtonElement>(null);

  // Rows of this scope. Undecryptable ones (no content, so no status) are listed with the tracked applications.
  const scoped = useMemo(
    () => rows.filter(({ content }) => (scope === 'saved' ? content?.status === 'saved' : content?.status !== 'saved')),
    [rows, scope],
  );

  // Status filters with their counts, only for statuses that have applications.
  const counts = useMemo(() => {
    const result = new Map<ApplicationStatus, number>();
    for (const { content } of scoped) if (content) result.set(content.status, (result.get(content.status) ?? 0) + 1);
    return APPLICATION_STATUSES.filter((status) => result.has(status)).map((status) => ({
      status,
      count: result.get(status) ?? 0,
    }));
  }, [scoped]);
  const activeFilter = counts.some(({ status }) => status === filter) ? filter : null;

  const visible = useMemo(() => {
    const words = fold(query).split(/\s+/).filter(Boolean);
    return scoped.filter(({ content }) => {
      if (activeFilter && content?.status !== activeFilter) return false;
      if (words.length === 0) return true;
      if (!content) return false;
      const haystack = fold([content.company, content.position, content.location ?? ''].join(' '));
      return words.every((word) => haystack.includes(word));
    });
  }, [scoped, activeFilter, query]);

  return (
    <>
      <header className="vault-header">
        <div>
          <h1 className="vault-title">{t(scope === 'saved' ? 'applications.savedTitle' : 'applications.title')}</h1>
          <p className="vault-subtitle">
            {t(scope === 'saved' ? 'applications.savedCount' : 'applications.count', { count: scoped.length })}
          </p>
        </div>
        <div className="vault-actions">
          <input
            type="search"
            className="input vault-search"
            placeholder={t('applications.search')}
            aria-label={t('applications.search')}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
            }}
          />
          <button
            ref={addButton}
            type="button"
            className="btn"
            onClick={() => {
              setAdding(true);
            }}
          >
            <span aria-hidden="true">+</span> {t('applications.add')}
          </button>
        </div>
      </header>

      {scope === 'tracked' && counts.length > 0 && (
        <div className="vault-filters" role="group" aria-label={t('applications.filters')}>
          <FilterChip label={t('applications.all')} count={scoped.length} active={activeFilter === null} onClick={() => { setFilter(null); }} />
          {counts.map(({ status, count }) => (
            <FilterChip
              key={status}
              label={t(`applications.status.${status}`)}
              count={count}
              active={activeFilter === status}
              onClick={() => {
                setFilter(status);
              }}
            />
          ))}
        </div>
      )}

      {visible.length === 0 ? (
        <p className="vault-empty">{scoped.length === 0 ? t('applications.empty') : t('applications.noMatch')}</p>
      ) : (
        <ApplicationsTable rows={visible} />
      )}

      {adding && (
        <AddApplicationDialog
          session={session}
          keys={keys}
          rows={rows}
          defaultStatus={scope === 'saved' ? 'saved' : 'applied'}
          onAdded={(row) => {
            onAdded(row);
            setAdding(false);
          }}
          onClose={() => {
            setAdding(false);
            addButton.current?.focus();
          }}
        />
      )}
    </>
  );
}

function FilterChip({ label, count, active, onClick }: { label: string; count: number; active: boolean; onClick: () => void }) {
  return (
    <button type="button" className="vault-chip" aria-pressed={active} onClick={onClick}>
      {label} <span className="vault-chip-count">{count}</span>
    </button>
  );
}

const COLUMNS = ['company', 'status', 'position', 'url', 'location', 'salary', 'appliedAt'] as const;

function ApplicationsTable({ rows }: { rows: ApplicationRow[] }) {
  const { t, formatDate } = useI18n();
  return (
    <div className="vault-table-wrap">
      <table className="vault-table">
        <thead>
          <tr>
            {COLUMNS.map((column) => (
              <th key={column} scope="col">
                {t(`applications.columns.${column}`)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ application, content }) =>
            content ? (
              <tr key={application.id}>
                <td className="vault-company">{content.company}</td>
                <td>
                  <span className="vault-pill" data-status={content.status}>
                    {t(`applications.status.${content.status}`)}
                  </span>
                </td>
                <td>{content.position}</td>
                <td>
                  {content.url ? (
                    <a className="vault-url" href={content.url} target="_blank" rel="noreferrer noopener" title={content.url}>
                      {shortUrl(content.url)}
                    </a>
                  ) : (
                    '—'
                  )}
                </td>
                <td>{content.location ?? '—'}</td>
                <td>{content.salary ?? '—'}</td>
                {/* A calendar date (YYYY-MM-DD), read as UTC so it shows the same day in every time zone. */}
                <td>{content.appliedAt ? formatDate(content.appliedAt, { dateStyle: 'short', timeZone: 'UTC' }) : '—'}</td>
              </tr>
            ) : (
              <tr key={application.id}>
                <td colSpan={COLUMNS.length} className="vault-undecryptable">
                  {t('applications.undecryptable')}
                </td>
              </tr>
            ),
          )}
        </tbody>
      </table>
    </div>
  );
}
