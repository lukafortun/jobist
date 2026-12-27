import { canEdit, type DecryptedRow } from '@jobist/client';
import { useState } from 'react';
import { useI18n } from '../../i18n';
import { Icon } from '../components/Icon';
import { EditForm } from './EditForm';

interface Props {
  row: DecryptedRow;
  /** Gets the application as saved, once updated. */
  onUpdated: (row: DecryptedRow) => void;
}

/** An application already saved for the current page: a summary to read, and a form to change it, on request. */
export function SavedApplication({ row, onUpdated }: Props) {
  const { t, locale } = useI18n();
  const { content } = row;
  const [mode, setMode] = useState<'read' | 'edit' | 'cancelled' | 'updated'>('read');

  // A plain date, without a time: read and written in UTC, so it is the same everywhere.
  const date = content.appliedAt && new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(content.appliedAt));

  return (
    <article className="stack" aria-label={`${content.company} — ${content.position}`}>
      <div className="saved-header">
        <div>
          <h2>{content.position}</h2>
          <p>{content.company}</p>
        </div>
        {mode !== 'edit' && canEdit(content) && (
          <button
            type="button"
            className="btn-small"
            // Back from the form: the keyboard goes on from here.
            autoFocus={mode !== 'read'}
            onClick={() => {
              setMode('edit');
            }}
          >
            <Icon name="pencil" />
            {t('update.edit')}
          </button>
        )}
      </div>
      {mode === 'edit' ? (
        <EditForm
          row={row}
          onSaved={(updated) => {
            onUpdated(updated);
            setMode('updated');
          }}
          onCancel={() => {
            setMode('cancelled');
          }}
        />
      ) : (
        <>
          <p className="summary">
            <span className="pill" data-status={content.status}>
              {t(`statuses.${content.status}`)}
            </span>
            {date && content.status !== 'saved' && <span>{t('update.appliedOn', { date })}</span>}
          </p>
          {content.notes && <p className="notes">{content.notes}</p>}
          {mode === 'updated' && (
            <p role="status" className="success">
              {t('update.done')}
            </p>
          )}
          {!canEdit(content) && <p className="field-hint">{t('update.newerVersion')}</p>}
        </>
      )}
    </article>
  );
}
