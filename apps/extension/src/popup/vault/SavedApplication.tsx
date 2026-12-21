import { canEdit, today, type DecryptedRow } from '@jobist/client';
import type { ApplicationStatus } from '@jobist/shared';
import { useState, type SubmitEvent } from 'react';
import { useI18n } from '../../i18n';
import { updateStatus } from '../../lib/vault';
import { Alert } from '../components/Alert';
import { useAction } from '../useAction';
import { StatusFields } from './StatusFields';

interface Props {
  row: DecryptedRow;
  /** Gets the application as saved, once updated. */
  onUpdated: (row: DecryptedRow) => void;
}

/** An application already saved for the current page: its status can be updated from here. */
export function SavedApplication({ row, onUpdated }: Props) {
  const { t } = useI18n();
  const { content } = row;
  const [status, setStatus] = useState<ApplicationStatus>(content.status);
  /** Date of the application, as typed; `null` until the user touches it. */
  const [typedDate, setTypedDate] = useState<string | null>(null);
  const [updated, setUpdated] = useState(false);
  const { busy, error, run } = useAction(() => {
    setTypedDate(null);
    setUpdated(true);
  });

  // Going from saved to applied usually happens the day it is sent. Otherwise, an unknown date is not guessed.
  const guess = content.status === 'saved' && status === 'applied' ? today() : '';
  const appliedAt = status === 'saved' ? '' : (typedDate ?? content.appliedAt ?? guess);
  // A date left on a saved posting does not count as a change until the status changes too.
  const changed = status !== content.status || (status !== 'saved' && appliedAt !== (content.appliedAt ?? ''));

  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    void run(async () => {
      onUpdated(await updateStatus(row, status, appliedAt || undefined));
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
