import { today, type DecryptedRow } from '@jobist/client';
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
  /** Gets the application as saved. */
  onSaved: (row: DecryptedRow) => void;
  onCancel: () => void;
}

/** Changes the status, the date and the notes of a saved application. The rest is changed in the web app. */
export function EditForm({ row, onSaved, onCancel }: Props) {
  const { t } = useI18n();
  const { content } = row;
  const [status, setStatus] = useState<ApplicationStatus>(content.status);
  /** Date of the application, as typed; `null` until the user touches it. */
  const [typedDate, setTypedDate] = useState<string | null>(null);
  const [notes, setNotes] = useState(content.notes ?? '');
  const { busy, error, run } = useAction();

  // Going from saved to applied usually happens the day it is sent. Otherwise, an unknown date is not guessed.
  const guess = content.status === 'saved' && status === 'applied' ? today() : '';
  const appliedAt = status === 'saved' ? '' : (typedDate ?? content.appliedAt ?? guess);
  // Going back to saved removes the date; one already on a saved posting is not shown, so it is left alone.
  const newDate = status === 'saved' && content.status === 'saved' ? content.appliedAt : appliedAt || undefined;
  const newNotes = notes === (content.notes ?? '') ? content.notes : notes.trim() || undefined;
  const changed = status !== content.status || newDate !== content.appliedAt || newNotes !== content.notes;

  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    void run(async () => {
      onSaved(await updateSaved(row, { status, appliedAt: newDate, notes: newNotes }));
    });
  };

  return (
    <form className="stack" onSubmit={submit}>
      <StatusFields autoFocus status={status} onStatus={setStatus} appliedAt={appliedAt} onAppliedAt={setTypedDate} />
      <TextArea label={t('save.notes')} rows={3} maxLength={20_000} value={notes} onChange={setNotes} />
      <Alert message={error} />
      <div className="form-actions">
        <button type="button" className="btn btn-secondary" disabled={busy} onClick={onCancel}>
          {t('update.cancel')}
        </button>
        <button type="submit" className="btn" disabled={busy || !changed}>
          {t(busy ? 'update.busy' : 'update.submit')}
        </button>
      </div>
    </form>
  );
}
