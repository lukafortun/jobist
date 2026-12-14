import { APPLICATION_STATUSES, type ApplicationStatus } from '@jobist/shared';
import { useEffect, useRef, useState, type SubmitEvent } from 'react';
import { addApplication } from '../../lib/vault';
import type { Posting } from '../../sites';
import { Alert } from '../components/Alert';
import { Field, TextArea } from '../components/Field';
import { STATUS_LABELS } from '../statuses';
import { useAction } from '../useAction';

/** Note under a field the page did not give, until the user fills it. */
const missing = (found: string | undefined, value: string, note = 'Not found on this page.') =>
  !found && !value.trim() ? note : undefined;

interface Props {
  url: string;
  /** What the site parsers read from the page: the form starts with it. */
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
  const [company, setCompany] = useState(posting.company ?? '');
  const [position, setPosition] = useState(posting.position ?? '');
  const [location, setLocation] = useState(posting.location ?? '');
  const [salary, setSalary] = useState(posting.salary ?? '');
  const [description, setDescription] = useState(posting.description ?? '');
  const [status, setStatus] = useState<ApplicationStatus>('saved');
  const [done, setDone] = useState(false);
  const { busy, error, run } = useAction(async () => {
    setDone(true);
    await onSaved();
  });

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
        ...(location.trim() && { location: location.trim() }),
        ...(salary.trim() && { salary: salary.trim() }),
        ...(description.trim() && { description: description.trim() }),
      }),
    );
  };

  if (done) {
    return (
      <p role="status" className="success">
        Saved to your vault.
      </p>
    );
  }

  return (
    <form ref={form} className="stack" onSubmit={submit}>
      {quickSave && !again && !complete && (
        <p role="status" className="field-hint">
          Not saved yet: this page did not give everything. Check the fields, then save.
        </p>
      )}
      <Field label="Company" required maxLength={200} value={company} onChange={setCompany} hint={missing(posting.company, company)} />
      <Field label="Position" required maxLength={200} value={position} onChange={setPosition} hint={missing(posting.position, position)} />
      <Field label="Location" maxLength={200} value={location} onChange={setLocation} hint={missing(posting.location, location)} />
      <Field label="Salary" maxLength={200} value={salary} onChange={setSalary} hint={missing(posting.salary, salary)} />
      <label className="field">
        Status
        <select
          className="input"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value as ApplicationStatus);
          }}
        >
          {APPLICATION_STATUSES.map((value) => (
            <option key={value} value={value}>
              {STATUS_LABELS[value]}
            </option>
          ))}
        </select>
      </label>
      {posting.description ? (
        <p className="muted">The posting's description is saved too ({posting.description.length} characters).</p>
      ) : (
        <TextArea
          label="Description"
          rows={4}
          maxLength={30_000}
          value={description}
          onChange={setDescription}
          hint={missing(posting.description, description, 'Not found on this page: copy it from there and paste it here.')}
        />
      )}
      <Alert message={error} />
      <button type="submit" className="btn" disabled={busy}>
        {busy ? 'Saving…' : again ? 'Save again' : 'Save this posting'}
      </button>
    </form>
  );
}
