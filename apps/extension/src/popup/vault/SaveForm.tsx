import { APPLICATION_STATUSES, type ApplicationStatus } from '@jobist/shared';
import { useState, type SubmitEvent } from 'react';
import { addApplication } from '../../lib/vault';
import { Alert } from '../components/Alert';
import { Field } from '../components/Field';
import { STATUS_LABELS } from '../statuses';
import { useAction } from '../useAction';
import type { Tab } from './useCurrentTab';

/**
 * Saves the current page as an application, encrypted before it is sent. The position starts as the page's title.
 * `again`: the page is already saved, the button says so.
 */
export function SaveForm({ tab, again, onSaved }: { tab: Tab; again: boolean; onSaved: () => Promise<void> }) {
  const [company, setCompany] = useState('');
  const [position, setPosition] = useState(tab.title.slice(0, 200));
  const [status, setStatus] = useState<ApplicationStatus>('saved');
  const [done, setDone] = useState(false);
  const { busy, error, run } = useAction(async () => {
    setDone(true);
    await onSaved();
  });

  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    void run(() => addApplication({ company: company.trim(), position: position.trim(), status, url: tab.url }));
  };

  if (done) {
    return (
      <p role="status" className="success">
        Saved to your vault.
      </p>
    );
  }

  return (
    <form className="stack" onSubmit={submit}>
      <Field label="Company" required maxLength={200} value={company} onChange={setCompany} />
      <Field label="Position" required maxLength={200} value={position} onChange={setPosition} />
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
      <Alert message={error} />
      <button type="submit" className="btn" disabled={busy}>
        {busy ? 'Saving…' : again ? 'Save again' : 'Save this posting'}
      </button>
    </form>
  );
}
