import { deriveApplicationKeys, type ApplicationKeys } from '@jobist/crypto';
import { APPLICATION_CONTENT_VERSION, APPLICATION_STATUSES, type ApplicationContent, type ApplicationStatus } from '@jobist/shared';
import { useEffect, useState, type SubmitEvent } from 'react';
import { useI18n } from './i18n';
import type { Session } from './lib/auth';
import { createApplication, findDuplicates, loadApplications, type ApplicationRow } from './lib/applications';
import { describeError } from './lib/errors';

/** Table of the user's applications, decrypted in the browser, with a form to add one. */
export function Applications({ session }: { session: Session }) {
  const { t } = useI18n();
  const [keys, setKeys] = useState<ApplicationKeys | null>(null);
  const [rows, setRows] = useState<ApplicationRow[] | null>(null);
  const [failure, setFailure] = useState<{ error: unknown } | null>(null);

  useEffect(() => {
    // Ignores the result if the session changed (or the panel was unmounted) in the meantime.
    const controller = new AbortController();
    void (async () => {
      try {
        const derived = await deriveApplicationKeys(session.dek);
        const loaded = await loadApplications(derived);
        if (controller.signal.aborted) return;
        setKeys(derived);
        setRows(loaded);
      } catch (e) {
        if (!controller.signal.aborted) setFailure({ error: e });
      }
    })();
    return () => {
      controller.abort();
    };
  }, [session]);

  if (failure) return <p role="alert">{describeError(t, failure.error)}</p>;
  if (!keys || !rows) return <p>{t('applications.loading')}</p>;

  return (
    <section>
      <h2>{t('applications.title', { count: rows.length })}</h2>
      <ApplicationsTable rows={rows} />
      <AddApplicationForm
        session={session}
        keys={keys}
        rows={rows}
        onAdded={(row) => {
          setRows([row, ...rows]);
        }}
      />
    </section>
  );
}

const COLUMNS = ['company', 'position', 'status', 'location', 'salary', 'appliedAt', 'url', 'notes', 'updatedAt'] as const;

function ApplicationsTable({ rows }: { rows: ApplicationRow[] }) {
  const { t, formatDate } = useI18n();
  if (rows.length === 0) return <p>{t('applications.empty')}</p>;
  return (
    <table>
      <thead>
        <tr>
          {COLUMNS.map((column) => (
            <th key={column}>{t(`applications.columns.${column}`)}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map(({ application, content }) => (
          <tr key={application.id}>
            {content ? (
              <>
                <td>{content.company}</td>
                <td>{content.position}</td>
                <td>{t(`applications.status.${content.status}`)}</td>
                <td>{content.location}</td>
                <td>{content.salary}</td>
                {/* A calendar date (YYYY-MM-DD), read as UTC so it shows the same day in every time zone. */}
                <td>{content.appliedAt && formatDate(content.appliedAt, { dateStyle: 'medium', timeZone: 'UTC' })}</td>
                <td>
                  {content.url && (
                    <a href={content.url} target="_blank" rel="noreferrer noopener">
                      {t('applications.link')}
                    </a>
                  )}
                </td>
                <td>{content.notes}</td>
              </>
            ) : (
              <td colSpan={8}>{t('applications.undecryptable')}</td>
            )}
            <td>{formatDate(application.updatedAt, { dateStyle: 'medium', timeStyle: 'short' })}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const emptyForm = {
  company: '',
  position: '',
  status: 'saved' as ApplicationStatus,
  url: '',
  location: '',
  salary: '',
  appliedAt: '',
  notes: '',
};

/** Builds the content from the form: empty optional fields are left out. */
const toContent = (form: typeof emptyForm): ApplicationContent => {
  const optional = (value: string) => (value.trim() === '' ? undefined : value.trim());
  const content: ApplicationContent = {
    v: APPLICATION_CONTENT_VERSION,
    company: form.company.trim(),
    position: form.position.trim(),
    status: form.status,
  };
  const url = optional(form.url);
  const location = optional(form.location);
  const salary = optional(form.salary);
  const appliedAt = optional(form.appliedAt);
  const notes = optional(form.notes);
  if (url !== undefined) content.url = url;
  if (location !== undefined) content.location = location;
  if (salary !== undefined) content.salary = salary;
  if (appliedAt !== undefined) content.appliedAt = appliedAt;
  if (notes !== undefined) content.notes = notes;
  return content;
};

function AddApplicationForm({
  session,
  keys,
  rows,
  onAdded,
}: {
  session: Session;
  keys: ApplicationKeys;
  rows: ApplicationRow[];
  onAdded: (row: ApplicationRow) => void;
}) {
  const { t } = useI18n();
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  /** Set when the URL is already saved: the next submit adds anyway. */
  const [duplicateWarning, setDuplicateWarning] = useState<string | null>(null);

  const set = (field: keyof typeof emptyForm) => (value: string) => {
    setForm({ ...form, [field]: value });
    if (field === 'url') setDuplicateWarning(null);
  };

  const submit = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    const content = toContent(form);

    if (content.url !== undefined && duplicateWarning === null) {
      const duplicates = findDuplicates(rows, content.url);
      if (duplicates.length > 0) {
        const names = duplicates.map(({ content: c }) => `${c?.company ?? '?'} (${c?.position ?? '?'})`).join(', ');
        setDuplicateWarning(t('applications.form.duplicate', { names }));
        return;
      }
    }

    setBusy(true);
    try {
      onAdded(await createApplication(session, keys, content));
      setForm(emptyForm);
      setDuplicateWarning(null);
    } catch (e) {
      setError(describeError(t, e));
    } finally {
      setBusy(false);
    }
  };

  const field = (name: Exclude<keyof typeof emptyForm, 'status' | 'notes'>, props: Record<string, unknown> = {}) => (
    <p>
      <label>
        {t(`applications.form.${name}`)}{' '}
        <input
          value={form[name]}
          onChange={(e) => {
            set(name)(e.target.value);
          }}
          {...props}
        />
      </label>
    </p>
  );

  return (
    <form onSubmit={(e) => void submit(e)}>
      <h3>{t('applications.form.title')}</h3>
      {field('company', { required: true, maxLength: 200 })}
      {field('position', { required: true, maxLength: 200 })}
      <p>
        <label>
          {t('applications.form.status')}{' '}
          <select
            value={form.status}
            onChange={(e) => {
              set('status')(e.target.value);
            }}
          >
            {APPLICATION_STATUSES.map((status) => (
              <option key={status} value={status}>
                {t(`applications.status.${status}`)}
              </option>
            ))}
          </select>
        </label>
      </p>
      {field('url', { type: 'url', maxLength: 2048, placeholder: 'https://…' })}
      {field('location', { maxLength: 200 })}
      {field('salary', { maxLength: 200 })}
      {field('appliedAt', { type: 'date' })}
      <p>
        <label>
          {t('applications.form.notes')}{' '}
          <textarea
            value={form.notes}
            maxLength={20_000}
            onChange={(e) => {
              set('notes')(e.target.value);
            }}
          />
        </label>
      </p>
      {duplicateWarning && <p role="status">{duplicateWarning}</p>}
      {error && <p role="alert">{error}</p>}
      <button type="submit" disabled={busy}>
        {busy ? t('applications.form.saving') : duplicateWarning ? t('applications.form.addAnyway') : t('applications.form.add')}
      </button>
    </form>
  );
}
