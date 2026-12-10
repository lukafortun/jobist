import type { ApplicationKeys } from '@jobist/crypto';
import { APPLICATION_STATUSES, type ApplicationContent, type ApplicationStatus } from '@jobist/shared';
import { useMemo, useState } from 'react';
import { useI18n } from '../i18n';
import { Listbox } from '../Listbox';
import { canEdit, editedContent, updateApplication, type ApplicationRow } from '../lib/applications';
import type { Session } from '../lib/auth';
import { describeError } from '../lib/errors';
import { ApplicationDetailDialog } from './ApplicationDetailDialog';
import { ApplicationFormDialog } from './ApplicationFormDialog';
import { shortUrl } from './format';
import { nextSort, SORTABLE_COLUMNS, sortRows, type Sort, type SortColumn } from './sort';

type DecryptedRow = ApplicationRow & { content: ApplicationContent };

/** What is open over the list: the add form, an application's details, or its edit form. */
type Dialog = { kind: 'add' } | { kind: 'detail'; id: string } | { kind: 'edit'; id: string } | null;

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
  onSaved,
  onDeleted,
}: {
  scope: Scope;
  session: Session;
  keys: ApplicationKeys;
  rows: ApplicationRow[];
  /** A new or updated application. */
  onSaved: (row: ApplicationRow) => void;
  onDeleted: (id: string) => void;
}) {
  const { t, locale } = useI18n();
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<Sort | null>(null);
  const [filter, setFilter] = useState<ApplicationStatus | null>(null);
  const [dialog, setDialog] = useState<Dialog>(null);
  /** Application whose status is being saved from the table, and the error of the last such change. */
  const [savingStatus, setSavingStatus] = useState<string | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);

  const changeStatus = async (row: DecryptedRow, status: ApplicationStatus) => {
    setSavingStatus(row.application.id);
    setStatusError(null);
    try {
      onSaved(await updateApplication(session, keys, row, editedContent(row.content, { ...row.content, status })));
    } catch (e) {
      setStatusError(describeError(t, e));
    } finally {
      setSavingStatus(null);
    }
  };
  // The row of the open dialog, looked up in the current list so it shows the latest version.
  const dialogRow =
    dialog && dialog.kind !== 'add'
      ? rows.find((row): row is DecryptedRow => row.application.id === dialog.id && row.content !== null)
      : undefined;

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
    const matching = scoped.filter(({ content }) => {
      if (activeFilter && content?.status !== activeFilter) return false;
      if (words.length === 0) return true;
      if (!content) return false;
      const haystack = fold([content.company, content.position, content.location ?? ''].join(' '));
      return words.every((word) => haystack.includes(word));
    });
    return sortRows(matching, sort, locale);
  }, [scoped, activeFilter, query, sort, locale]);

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
            type="button"
            className="btn"
            onClick={() => {
              setDialog({ kind: 'add' });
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

      {statusError && (
        <p role="alert" className="alert vault-table-alert">
          {statusError}
        </p>
      )}

      {visible.length === 0 ? (
        <p className="vault-empty">{scoped.length === 0 ? t('applications.empty') : t('applications.noMatch')}</p>
      ) : (
        <ApplicationsTable
          rows={visible}
          sort={sort}
          onSort={(column) => {
            setSort(nextSort(sort, column));
          }}
          savingStatus={savingStatus}
          onOpen={(id) => {
            setDialog({ kind: 'detail', id });
          }}
          onStatusChange={(row, status) => void changeStatus(row, status)}
        />
      )}

      {dialog?.kind === 'add' && (
        <ApplicationFormDialog
          session={session}
          keys={keys}
          rows={rows}
          defaultStatus={scope === 'saved' ? 'saved' : 'applied'}
          onSaved={(row) => {
            onSaved(row);
            setDialog(null);
          }}
          onClose={() => {
            setDialog(null);
          }}
        />
      )}
      {dialog?.kind === 'detail' && dialogRow && (
        <ApplicationDetailDialog
          row={dialogRow}
          onEdit={() => {
            setDialog({ kind: 'edit', id: dialog.id });
          }}
          onDeleted={(id) => {
            onDeleted(id);
            setDialog(null);
          }}
          onClose={() => {
            setDialog(null);
          }}
        />
      )}
      {dialog?.kind === 'edit' && dialogRow && (
        <ApplicationFormDialog
          session={session}
          keys={keys}
          rows={rows}
          editing={dialogRow}
          onSaved={(row) => {
            onSaved(row);
            setDialog({ kind: 'detail', id: dialog.id });
          }}
          onClose={() => {
            setDialog({ kind: 'detail', id: dialog.id });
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

const COLUMNS = SORTABLE_COLUMNS;

function ApplicationsTable({
  rows,
  sort,
  onSort,
  savingStatus,
  onOpen,
  onStatusChange,
}: {
  rows: ApplicationRow[];
  sort: Sort | null;
  onSort: (column: SortColumn) => void;
  savingStatus: string | null;
  onOpen: (id: string) => void;
  onStatusChange: (row: DecryptedRow, status: ApplicationStatus) => void;
}) {
  const { t, formatDate } = useI18n();
  return (
    <div className="vault-table-wrap">
      <table className="vault-table">
        <thead>
          <tr>
            {COLUMNS.map((column) => {
              const direction = sort?.column === column ? sort.direction : undefined;
              return (
                <th key={column} scope="col" aria-sort={direction}>
                  <button
                    type="button"
                    className="vault-sort"
                    data-direction={direction}
                    onClick={() => {
                      onSort(column);
                    }}
                  >
                    {t(`applications.columns.${column}`)}
                    <svg width="10" height="14" viewBox="0 0 10 14" aria-hidden="true">
                      <path className="vault-sort-up" d="M2 5.5 5 2.5 8 5.5" />
                      <path className="vault-sort-down" d="M2 8.5 5 11.5 8 8.5" />
                    </svg>
                  </button>
                </th>
              );
            })}
            <th scope="col">
              <span className="sr-only">{t('applications.detail.details')}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const { application, content } = row;
            return content ? (
              // The whole row opens the details for mouse users; the button at the end does it from the keyboard.
              <tr
                key={application.id}
                className="vault-row"
                onClick={(e) => {
                  // A click on the posting link opens the posting, not the details.
                  if (!(e.target instanceof Element && e.target.closest('a'))) onOpen(application.id);
                }}
              >
                <td className="vault-company">{content.company}</td>
                {/* Changing the status here saves it at once; clicks stay in the cell, they do not open the details. */}
                <td
                  onClick={(e) => {
                    e.stopPropagation();
                  }}
                >
                  <Listbox
                    value={content.status}
                    options={APPLICATION_STATUSES}
                    onChange={(status) => {
                      onStatusChange({ application, content }, status);
                    }}
                    label={t('applications.statusOf', { company: content.company })}
                    renderValue={(status) => <StatusPill status={status} />}
                    renderOption={(status) => <StatusPill status={status} />}
                    disabled={savingStatus === application.id || !canEdit(content)}
                    triggerClassName="vault-status-trigger"
                  />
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
                <td className="vault-open-cell">
                  <button
                    type="button"
                    className="vault-open"
                    aria-label={t('applications.detail.open', { company: content.company })}
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpen(application.id);
                    }}
                  >
                    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M6 3.5 10.5 8 6 12.5" />
                    </svg>
                  </button>
                </td>
              </tr>
            ) : (
              <tr key={application.id}>
                <td colSpan={COLUMNS.length + 1} className="vault-undecryptable">
                  {t('applications.undecryptable')}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function StatusPill({ status }: { status: ApplicationStatus }) {
  const { t } = useI18n();
  return (
    <span className="vault-pill" data-status={status}>
      {t(`applications.status.${status}`)}
    </span>
  );
}
