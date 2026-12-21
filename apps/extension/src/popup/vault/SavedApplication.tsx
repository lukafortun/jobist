import { canEdit, today, type DecryptedRow } from '@jobist/client';
import type { ApplicationStatus } from '@jobist/shared';
import { useState, type SubmitEvent } from 'react';
import { useI18n } from '../../i18n';
import { updateSaved } from '../../lib/vault';
import { Alert } from '../components/Alert';
import { TextArea } from '../components/Field';
import { useAction } from '../useAction';
import { StatusFields } from './StatusFields';

interface Props {
  row: DecryptedRow;
  /** Gets the application as saved, once updated. */
  onUpdated: (row: DecryptedRow) => void;
}

/** An application already saved for the current page: its status and notes can be updated from here. */
export function SavedApplication({ row, onUpdated }: Props) {
  const { t } = useI18n();
  const { content } = row;
  const [status, setStatus] = useState<ApplicationStatus>(content.status);
  /** Date of the application, as typed; `null` until the user touches it. */
  const [typedDate, setTypedDate] = useState<string | null>(null);
  /** Notes, as typed; `null` until the user touches them. */
  const [typedNotes, setTypedNotes] = useState<string | null>(null);
  const [updated, setUpdated] = useState(false);
  const { busy, error, run } = useAction(() => {
    setTypedDate(null);
    setTypedNotes(null);
    setUpdated(true);
  });

  // Going from saved to applied usually happens the day it is sent. Otherwise, an unknown date is not guessed.
  const guess = content.status === 'saved' && status === 'applied' ? today() : '';
  const appliedAt = status === 'saved' ? '' : (typedDate ?? content.appliedAt ?? guess);
  // Going back to saved removes the date; one already on a saved posting is not shown, so it is left alone.
  const newDate = status === 'saved' && content.status === 'saved' ? content.appliedAt : appliedAt || undefined;
  const notes = typedNotes ?? content.notes ?? '';
  const newNotes = typedNotes === null ? content.notes : typedNotes.trim() || undefined;
  const changed = status !== content.status || newDate !== content.appliedAt || newNotes !== content.notes;

  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    void run(async () => {
      onUpdated(await updateSaved(row, { status, appliedAt: newDate, notes: newNotes }));
    });
  };

  const name = `${content.company} — ${content.position}`;
  if (!canEdit(content)) {
    return (
      <div>
        {name} <span className="pill">{t(`statuses.${content.status}`)}</span>
        <p className="field-hint">{t('update.newerVersion')}</p>
      </div>
    );
  }
  return (
    <form className="stack" aria-label={name} onSubmit={submit}>
      <p>{name}</p>
      <StatusFields status={status} onStatus={setStatus} appliedAt={appliedAt} onAppliedAt={setTypedDate} />
      <TextArea label={t('save.notes')} rows={3} maxLength={20_000} value={notes} onChange={setTypedNotes} />
      <Alert message={error} />
      {updated && !changed && (
        <p role="status" className="success">
          {t('update.done')}
        </p>
      )}
      <button type="submit" className="btn" disabled={busy || !changed}>
        {t(busy ? 'update.busy' : 'update.submit')}
      </button>
    </form>
  );
}
