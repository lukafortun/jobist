import type { ApplicationContent } from '@jobist/shared';
import { useState, type ReactNode } from 'react';
import { useI18n } from '../i18n';
import { ApiError } from '../lib/api';
import { canEdit, deleteApplication, type ApplicationRow } from '../lib/applications';
import { describeError } from '../lib/errors';
import { Modal } from './Modal';

/**
 * Details of an application, with its full description and notes. Deleting asks for a confirmation first: it is
 * permanent.
 */
export function ApplicationDetailDialog({
  row,
  onEdit,
  onDeleted,
  onClose,
}: {
  row: ApplicationRow & { content: ApplicationContent };
  onEdit: () => void;
  onDeleted: (id: string) => void;
  onClose: () => void;
}) {
  const { t, formatDate } = useI18n();
  const { application, content } = row;
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const editable = canEdit(content);

  const remove = async () => {
    setBusy(true);
    setError(null);
    try {
      await deleteApplication(application.id);
      onDeleted(application.id);
    } catch (e) {
      // Already deleted (from another tab or device): the goal is reached.
      if (e instanceof ApiError && e.status === 404) {
        onDeleted(application.id);
        return;
      }
      setError(describeError(t, e));
      setBusy(false);
    }
  };

  return (
    <Modal title={content.company} subtitle={content.position} busy={busy} onClose={onClose}>
      <dl className="detail-grid">
        <Item label={t('applications.columns.company')}>{content.company}</Item>
        <Item label={t('applications.columns.position')}>{content.position}</Item>
        <Item label={t('applications.columns.status')}>
          <span className="vault-pill" data-status={content.status}>
            {t(`applications.status.${content.status}`)}
          </span>
        </Item>
        <Item label={t('applications.columns.salary')}>{content.salary}</Item>
        <Item label={t('applications.columns.location')}>{content.location}</Item>
        <Item label={t('applications.columns.appliedAt')}>
          {/* A calendar date (YYYY-MM-DD), read as UTC so it shows the same day in every time zone. */}
          {content.appliedAt && formatDate(content.appliedAt, { dateStyle: 'short', timeZone: 'UTC' })}
        </Item>
        <Item label={t('applications.form.url')} wide>
          {content.url && (
            <a className="detail-url" href={content.url} target="_blank" rel="noreferrer noopener">
              {content.url.replace(/^https?:\/\/(www\.)?/, '')}
            </a>
          )}
        </Item>
        <Item label={t('applications.form.description')} wide text>
          {content.description}
        </Item>
        <Item label={t('applications.form.notes')} wide text>
          {content.notes}
        </Item>
      </dl>

      {!editable && <p className="field-hint">{t('applications.detail.newerVersion')}</p>}
      {error && (
        <p role="alert" className="alert">
          {error}
        </p>
      )}

      {confirming ? (
        <div className="detail-confirm" role="alertdialog" aria-label={t('applications.detail.confirmDelete')}>
          <p>{t('applications.detail.confirmDelete')}</p>
          <div className="modal-actions">
            <button
              type="button"
              className="btn btn-secondary"
              disabled={busy}
              onClick={() => {
                setConfirming(false);
              }}
            >
              {t('applications.form.cancel')}
            </button>
            <button type="button" className="btn btn-danger" disabled={busy} onClick={() => void remove()} autoFocus>
              {busy && <span className="spinner" aria-hidden="true" />}
              {busy ? t('applications.detail.deleting') : t('applications.detail.confirm')}
            </button>
          </div>
        </div>
      ) : (
        <div className="modal-actions detail-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              setConfirming(true);
            }}
          >
            {t('applications.detail.delete')}
          </button>
          <button type="button" className="btn btn-secondary detail-close" onClick={onClose}>
            {t('applications.detail.close')}
          </button>
          <button type="button" className="btn" onClick={onEdit} disabled={!editable}>
            {t('applications.detail.edit')}
          </button>
        </div>
      )}
    </Modal>
  );
}

/** A label and its value; "—" when there is none. `text`: long free text, line breaks kept. */
function Item({ label, wide, text, children }: { label: string; wide?: boolean; text?: boolean; children: ReactNode }) {
  const empty = children === undefined || children === '' || children === false;
  return (
    <div className={wide ? 'detail-item detail-wide' : 'detail-item'}>
      <dt>{label}</dt>
      <dd className={text && !empty ? 'detail-text' : undefined}>{empty ? '—' : children}</dd>
    </div>
  );
}
