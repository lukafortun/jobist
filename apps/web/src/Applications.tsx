import { deriveApplicationKeys, type ApplicationKeys } from '@jobist/crypto';
import { APPLICATION_CONTENT_VERSION, APPLICATION_STATUSES, type ApplicationContent, type ApplicationStatus } from '@jobist/shared';
import { useEffect, useState, type SubmitEvent } from 'react';
import { ApiError } from './lib/api';
import type { Session } from './lib/auth';
import { createApplication, findDuplicates, loadApplications, type ApplicationRow } from './lib/applications';

const errorMessage = (error: unknown) => {
  if (error instanceof ApiError && error.code === 'too_many_requests') return 'Too many requests. Wait a minute and try again.';
  if (error instanceof ApiError) return `Server error (${String(error.status)} ${error.code}).`;
  if (error instanceof TypeError) return 'Server unreachable.';
  if (error instanceof Error && error.message === 'invalid_content') return 'Some fields are invalid.';
  return 'Unexpected error.';
};

/** Table of the user's applications, decrypted in the browser, with a form to add one. */
export function Applications({ session }: { session: Session }) {
  const [keys, setKeys] = useState<ApplicationKeys | null>(null);
  const [rows, setRows] = useState<ApplicationRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);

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
        if (!controller.signal.aborted) setError(errorMessage(e));
      }
    })();
    return () => {
      controller.abort();
    };
  }, [session]);

  if (error) return <p role="alert">{error}</p>;
  if (!keys || !rows) return <p>Loading applications…</p>;

  return (
    <section>
      <h2>Applications ({rows.length})</h2>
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

function ApplicationsTable({ rows }: { rows: ApplicationRow[] }) {
  if (rows.length === 0) return <p>No applications yet.</p>;
  return (
    <table>
      <thead>
        <tr>
          <th>Company</th>
          <th>Position</th>
          <th>Status</th>
          <th>Location</th>
          <th>Salary</th>
          <th>Applied</th>
          <th>Posting</th>
          <th>Notes</th>
          <th>Updated</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(({ application, content }) => (
          <tr key={application.id}>
            {content ? (
              <>
                <td>{content.company}</td>
                <td>{content.position}</td>
                <td>{content.status}</td>
                <td>{content.location}</td>
                <td>{content.salary}</td>
                <td>{content.appliedAt}</td>
                <td>
                  {content.url && (
                    <a href={content.url} target="_blank" rel="noreferrer noopener">
                      link
                    </a>
                  )}
                </td>
                <td>{content.notes}</td>
              </>
            ) : (
              <td colSpan={8}>Unable to decrypt this application.</td>
            )}
            <td>{new Date(application.updatedAt).toLocaleString()}</td>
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
        setDuplicateWarning(`This posting is already saved: ${names}. Submit again to add it anyway.`);
        return;
      }
    }

    setBusy(true);
    try {
      onAdded(await createApplication(session, keys, content));
      setForm(emptyForm);
      setDuplicateWarning(null);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const field = (label: string, name: keyof typeof emptyForm, props: Record<string, unknown> = {}) => (
    <p>
      <label>
        {label}{' '}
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
      <h3>Add an application</h3>
      {field('Company', 'company', { required: true, maxLength: 200 })}
      {field('Position', 'position', { required: true, maxLength: 200 })}
      <p>
        <label>
          Status{' '}
          <select
            value={form.status}
            onChange={(e) => {
              set('status')(e.target.value);
            }}
          >
            {APPLICATION_STATUSES.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>
        </label>
      </p>
      {field('Posting URL', 'url', { type: 'url', maxLength: 2048, placeholder: 'https://…' })}
      {field('Location', 'location', { maxLength: 200 })}
      {field('Salary', 'salary', { maxLength: 200 })}
      {field('Applied on', 'appliedAt', { type: 'date' })}
      <p>
        <label>
          Notes{' '}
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
        {busy ? 'Saving…' : duplicateWarning ? 'Add anyway' : 'Add'}
      </button>
    </form>
  );
}
