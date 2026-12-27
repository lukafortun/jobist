import { today } from '@jobist/client';
import { APPLICATION_STATUSES, type ApplicationStatus } from '@jobist/shared';
import { useI18n } from '../../i18n';
import { Field } from '../components/Field';

interface Props {
  status: ApplicationStatus;
  onStatus: (status: ApplicationStatus) => void;
  /** `YYYY-MM-DD`, or empty. Not asked for a posting that is only saved. */
  appliedAt: string;
  onAppliedAt: (date: string) => void;
  autoFocus?: boolean;
}

/** The status of an application, and the date it was sent once it was. */
export function StatusFields({ status, onStatus, appliedAt, onAppliedAt, autoFocus = false }: Props) {
  const { t } = useI18n();
  return (
    <div className="field-row">
      <label className="field">
        {t('save.status')}
        <select
          className="input"
          autoFocus={autoFocus}
          value={status}
          onChange={(e) => {
            onStatus(e.target.value as ApplicationStatus);
          }}
        >
          {APPLICATION_STATUSES.map((value) => (
            <option key={value} value={value}>
              {t(`statuses.${value}`)}
            </option>
          ))}
        </select>
      </label>
      {status !== 'saved' && (
        <Field label={t('save.appliedAt')} type="date" max={today()} value={appliedAt} onChange={onAppliedAt} />
      )}
    </div>
  );
}
