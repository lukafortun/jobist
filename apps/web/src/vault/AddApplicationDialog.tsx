import type { ApplicationKeys } from '@jobist/crypto';
import {
  APPLICATION_CONTENT_VERSION,
  APPLICATION_STATUSES,
  type ApplicationContent,
  type ApplicationStatus,
} from '@jobist/shared';
import { useEffect, useId, useState, type KeyboardEvent, type SubmitEvent } from 'react';
import { useI18n } from '../i18n';
import { createApplication, findDuplicates, type ApplicationRow } from '../lib/applications';
import type { Session } from '../lib/auth';
import { describeError } from '../lib/errors';

interface Form {
  company: string;
  position: string;
  status: ApplicationStatus;
  url: string;
  location: string;
  salary: string;
  appliedAt: string;
  description: string;
  notes: string;
}

/** Builds the content from the form: empty optional fields are left out. */
const toContent = (form: Form): ApplicationContent => {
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
  const description = optional(form.description);
  const notes = optional(form.notes);
  if (url !== undefined) content.url = url;
  if (location !== undefined) content.location = location;
  if (salary !== undefined) content.salary = salary;
  if (appliedAt !== undefined) content.appliedAt = appliedAt;
  if (description !== undefined) content.description = description;
  if (notes !== undefined) content.notes = notes;
  return content;
};

/**
 * Modal to add an application: encrypted in the browser, then sent. When the URL is already saved, it warns first and
 * a second submit adds it anyway. Escape or a click outside closes it.
 */
export function AddApplicationDialog({
  session,
  keys,
  rows,
  defaultStatus,
  onAdded,
  onClose,
}: {
  session: Session;
  keys: ApplicationKeys;
  rows: ApplicationRow[];
  defaultStatus: ApplicationStatus;
  onAdded: (row: ApplicationRow) => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const ids = useId();
  const [form, setForm] = useState<Form>({
    company: '',
    position: '',
    status: defaultStatus,
    url: '',
    location: '',
    salary: '',
    appliedAt: '',
    description: '',
    notes: '',
  });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  /** Set when the URL is already saved: the next submit adds anyway. */
  const [duplicateWarning, setDuplicateWarning] = useState<string | null>(null);

  // The page behind does not scroll while the dialog is open.
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  const set = (field: keyof Form) => (value: string) => {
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
    } catch (e) {
      setError(describeError(t, e));
      setBusy(false);
    }
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && !busy) onClose();
  };

  const field = (name: Exclude<keyof Form, 'status' | 'description' | 'notes'>, props: Record<string, unknown> = {}) => (
    <div className="field">
      <label htmlFor={`${ids}-${name}`}>{t(`applications.form.${name}`)}</label>
      <input
        id={`${ids}-${name}`}
        className="input"
        value={form[name]}
        onChange={(e) => {
          set(name)(e.target.value);
        }}
        {...props}
      />
    </div>
  );

  return (
    <div
      className="modal-backdrop"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
    >
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby={`${ids}-title`} onKeyDown={onKeyDown}>
        <header className="modal-header">
          <h2 id={`${ids}-title`}>{t('applications.form.title')}</h2>
          <button type="button" className="modal-close" aria-label={t('applications.form.close')} onClick={onClose} disabled={busy}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </header>
        <form className="modal-form" onSubmit={(e) => void submit(e)}>
          <div className="modal-grid">
            {field('company', { required: true, maxLength: 200, autoFocus: true })}
            {field('position', { required: true, maxLength: 200 })}
            <div className="field">
              <label htmlFor={`${ids}-status`}>{t('applications.form.status')}</label>
              <select
                id={`${ids}-status`}
                className="input"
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
            </div>
            {field('appliedAt', { type: 'date' })}
            {field('location', { maxLength: 200 })}
            {field('salary', { maxLength: 200 })}
            <div className="modal-wide">{field('url', { type: 'url', maxLength: 2048, placeholder: 'https://…' })}</div>
            <div className="field modal-wide">
              <label htmlFor={`${ids}-description`}>{t('applications.form.description')}</label>
              <textarea
                id={`${ids}-description`}
                className="input modal-description"
                rows={10}
                maxLength={30_000}
                aria-describedby={`${ids}-description-hint`}
                value={form.description}
                onChange={(e) => {
                  set('description')(e.target.value);
                }}
              />
              <p id={`${ids}-description-hint`} className="field-hint">
                {t('applications.form.descriptionHint')}
              </p>
            </div>
            <div className="field modal-wide">
              <label htmlFor={`${ids}-notes`}>{t('applications.form.notes')}</label>
              <textarea
                id={`${ids}-notes`}
                className="input"
                rows={4}
                maxLength={20_000}
                value={form.notes}
                onChange={(e) => {
                  set('notes')(e.target.value);
                }}
              />
            </div>
          </div>
          {duplicateWarning && (
            <p role="status" className="alert">
              {duplicateWarning}
            </p>
          )}
          {error && (
            <p role="alert" className="alert">
              {error}
            </p>
          )}
          <div className="modal-actions">
            <button type="button" className="btn btn-secondary" onClick={onClose} disabled={busy}>
              {t('applications.form.cancel')}
            </button>
            <button type="submit" className="btn" disabled={busy}>
              {busy && <span className="spinner" aria-hidden="true" />}
              {busy
                ? t('applications.form.saving')
                : duplicateWarning
                  ? t('applications.form.addAnyway')
                  : t('applications.form.add')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
