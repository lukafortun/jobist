import type { ApplicationKeys } from '@jobist/crypto';
import {
  APPLICATION_CONTENT_VERSION,
  APPLICATION_STATUSES,
  type ApplicationContent,
  type ApplicationStatus,
} from '@jobist/shared';
import { useId, useState, type SubmitEvent } from 'react';
import { useI18n } from '../i18n';
import {
  createApplication,
  editedContent,
  findDuplicates,
  updateApplication,
  type ApplicationRow,
} from '../lib/applications';
import type { Session } from '../lib/auth';
import { describeError } from '../lib/errors';
import { Modal } from './Modal';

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

const formFrom = (content: ApplicationContent): Form => ({
  company: content.company,
  position: content.position,
  status: content.status,
  url: content.url ?? '',
  location: content.location ?? '',
  salary: content.salary ?? '',
  appliedAt: content.appliedAt ?? '',
  description: content.description ?? '',
  notes: content.notes ?? '',
});

/** The fields of the form, trimmed; an empty optional field is `undefined` (left out, or removed on an edit). */
const fieldsOf = (form: Form) => {
  const optional = (value: string) => (value.trim() === '' ? undefined : value.trim());
  return {
    company: form.company.trim(),
    position: form.position.trim(),
    status: form.status,
    url: optional(form.url),
    location: optional(form.location),
    salary: optional(form.salary),
    appliedAt: optional(form.appliedAt),
    description: optional(form.description),
    notes: optional(form.notes),
  };
};

/**
 * Form to add an application, or edit one (`editing`): encrypted in the browser, then sent. When the URL is already
 * saved in another application, it warns first and a second submit goes ahead anyway.
 */
export function ApplicationFormDialog({
  session,
  keys,
  rows,
  editing,
  defaultStatus = 'applied',
  onSaved,
  onClose,
}: {
  session: Session;
  keys: ApplicationKeys;
  rows: ApplicationRow[];
  /** The application to edit; none to add one. Its content must be decrypted. */
  editing?: ApplicationRow & { content: ApplicationContent };
  defaultStatus?: ApplicationStatus;
  onSaved: (row: ApplicationRow) => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const ids = useId();
  const [form, setForm] = useState<Form>(() =>
    editing
      ? formFrom(editing.content)
      : { company: '', position: '', status: defaultStatus, url: '', location: '', salary: '', appliedAt: '', description: '', notes: '' },
  );
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  /** Set when the URL is already saved: the next submit goes ahead anyway. */
  const [duplicateWarning, setDuplicateWarning] = useState<string | null>(null);

  const set = (field: keyof Form) => (value: string) => {
    setForm({ ...form, [field]: value });
    if (field === 'url') setDuplicateWarning(null);
  };

  const submit = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    const fields = fieldsOf(form);

    if (fields.url !== undefined && duplicateWarning === null) {
      const others = editing ? rows.filter((row) => row.application.id !== editing.application.id) : rows;
      const duplicates = findDuplicates(others, fields.url);
      if (duplicates.length > 0) {
        const names = duplicates.map(({ content: c }) => `${c?.company ?? '?'} (${c?.position ?? '?'})`).join(', ');
        setDuplicateWarning(t('applications.form.duplicate', { names }));
        return;
      }
    }

    setBusy(true);
    try {
      if (editing) {
        onSaved(await updateApplication(session, keys, editing, editedContent(editing.content, fields)));
      } else {
        const content = Object.fromEntries(Object.entries(fields).filter(([, value]) => value !== undefined));
        onSaved(await createApplication(session, keys, { v: APPLICATION_CONTENT_VERSION, ...content } as ApplicationContent));
      }
    } catch (e) {
      setError(describeError(t, e));
      setBusy(false);
    }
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
    <Modal title={t(editing ? 'applications.form.editTitle' : 'applications.form.title')} busy={busy} level={editing ? 2 : 1} onClose={onClose}>
      <form className="modal-form" onSubmit={(e) => void submit(e)}>
        <div className="modal-grid">
          {field('company', { required: true, maxLength: 200, 'data-autofocus': true })}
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
                ? t(editing ? 'applications.form.saveAnyway' : 'applications.form.addAnyway')
                : t(editing ? 'applications.form.save' : 'applications.form.add')}
          </button>
        </div>
      </form>
    </Modal>
  );
}
