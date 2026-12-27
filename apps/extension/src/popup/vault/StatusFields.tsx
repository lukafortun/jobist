import { APPLICATION_STATUSES, type ApplicationStatus } from '@jobist/shared';
import { useId, useRef, useState } from 'react';
import { useI18n } from '../../i18n';
import { Icon } from '../components/Icon';
import { Calendar } from './Calendar';
import { formatDate } from './date';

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
  const { t, locale } = useI18n();
  const id = useId();
  const dateButton = useRef<HTMLButtonElement>(null);
  const [picking, setPicking] = useState(false);
  const close = () => {
    setPicking(false);
    dateButton.current?.focus();
  };

  return (
    <>
      <div className="field-row">
        <label className="field">
          {t('save.status')}
          <select
            className="input"
            autoFocus={autoFocus}
            value={status}
            onChange={(e) => {
              setPicking(false);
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
          <div className="field">
            <span id={`${id}-label`}>{t('save.appliedAt')}</span>
            <button
              ref={dateButton}
              type="button"
              id={`${id}-date`}
              className="input date-button"
              aria-labelledby={`${id}-label ${id}-date`}
              aria-expanded={picking}
              aria-controls={picking ? `${id}-calendar` : undefined}
              onClick={() => {
                setPicking(!picking);
              }}
            >
              {appliedAt ? formatDate(appliedAt, locale) : t('calendar.pick')}
              <Icon name="calendar" />
            </button>
          </div>
        )}
      </div>
      {picking && (
        <Calendar
          id={`${id}-calendar`}
          value={appliedAt}
          onPick={(date) => {
            onAppliedAt(date);
            close();
          }}
          onClose={close}
        />
      )}
    </>
  );
}
