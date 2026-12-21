import { today } from '@jobist/client';
import { APPLICATION_STATUSES, type ApplicationStatus } from '@jobist/shared';
import { useEffect, useRef, useState, type SubmitEvent } from 'react';
import { useI18n } from '../../i18n';
import { addApplication } from '../../lib/vault';
import type { Posting } from '@jobist/sites';
import { Alert } from '../components/Alert';
import { Field, TextArea } from '../components/Field';
import { useAction } from '../useAction';

interface Props {
  url: string;
  /** What was read from the page: the form starts with it. */
  posting: Posting;
  /** The page is already saved: the button says so. */
  again: boolean;
  /**
   * Submit the form right away, unless the page is already saved or did not give the company, the position and the
   * description: then the user checks it first.
   */
  quickSave: boolean;
  onSaved: () => Promise<void>;
}

/** Saves the current page as an application, encrypted before it is sent, with the posting's text. */
export function SaveForm({ url, posting, again, quickSave, onSaved }: Props) {
  const { t } = useI18n();
  const [company, setCompany] = useState(posting.company ?? '');
  const [position, setPosition] = useState(posting.position ?? '');
  const [location, setLocation] = useState(posting.location ?? '');
  const [salary, setSalary] = useState(posting.salary ?? '');
  const [description, setDescription] = useState(posting.description ?? '');
  const [status, setStatus] = useState<ApplicationStatus>('saved');
  /** Date of the application, as typed; `null` until the user touches it. */
  const [typedDate, setTypedDate] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const { busy, error, run } = useAction(async () => {
    setDone(true);
    await onSaved();
  });

  // Usually saved the day it is sent. An application already further along was sent some other day: left to the user.
  const appliedAt = status === 'saved' ? '' : (typedDate ?? (status === 'applied' ? today() : ''));

  /** Note under a field the page did not give, until the user fills it. */
  const missing = (found: string | undefined, value: string, note = t('save.missing')) =>
    !found && !value.trim() ? note : undefined;

  const complete = Boolean(posting.company && posting.position && posting.description);
  const form = useRef<HTMLFormElement>(null);
  const submitted = useRef(false);
  useEffect(() => {
    if (!quickSave || !complete || again || submitted.current) return;
    submitted.current = true;
    form.current?.requestSubmit();
  }, [quickSave, complete, again]);

  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    void run(() =>
      addApplication({
        company: company.trim(),
        position: position.trim(),
        status,
        url,
        ...(appliedAt && { appliedAt }),
        ...(location.trim() && { location: location.trim() }),
        ...(salary.trim() && { salary: salary.trim() }),
        ...(description.trim() && { description: description.trim() }),
      }),
    );
  };

  if (done) {
    return (
      <p role="status" className="success">
        {t('save.done')}
      </p>
    );
  }

  return (
    <form ref={form} className="stack" onSubmit={submit}>
      {quickSave && !again && !complete && (
        <p role="status" className="field-hint">
          {t('save.incomplete')}
        </p>
      )}
      <Field label={t('save.company')} required maxLength={200} value={company} onChange={setCompany} hint={missing(posting.company, company)} />
      <Field label={t('save.position')} required maxLength={200} value={position} onChange={setPosition} hint={missing(posting.position, position)} />
      <Field label={t('save.location')} maxLength={200} value={location} onChange={setLocation} hint={missing(posting.location, location)} />
      <Field label={t('save.salary')} maxLength={200} value={salary} onChange={setSalary} hint={missing(posting.salary, salary)} />
      <label className="field">
        {t('save.status')}
        <select
          className="input"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value as ApplicationStatus);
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
        <Field label={t('save.appliedAt')} type="date" max={today()} value={appliedAt} onChange={setTypedDate} />
      )}
      {posting.description ? (
        <p className="muted">{t('save.descriptionFound', { count: posting.description.length })}</p>
      ) : (
        <TextArea
          label={t('save.description')}
          rows={4}
          maxLength={30_000}
          value={description}
          onChange={setDescription}
          hint={missing(posting.description, description, t('save.missingDescription'))}
        />
      )}
      <Alert message={error} />
      <button type="submit" className="btn" disabled={busy}>
        {t(busy ? 'save.busy' : again ? 'save.again' : 'save.submit')}
      </button>
    </form>
  );
}
