import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { StrictMode, useState } from 'react';
import { beforeEach, describe, expect, it } from 'vitest';
import { renderWithI18n } from '../test-utils';
import { Modal } from './Modal';

/** A page with a "details" dialog, which can be replaced by an "edit" one, like an application's. */
function Page({ busy = false }: { busy?: boolean }) {
  const [dialog, setDialog] = useState<'details' | 'edit' | null>(null);
  const go = (next: typeof dialog) => () => {
    setDialog(next);
  };
  return (
    <>
      <button onClick={go('details')}>open</button>
      {dialog === 'details' && (
        <Modal title="Details" busy={busy} onClose={go(null)}>
          <button onClick={go('edit')}>edit</button>
        </Modal>
      )}
      {dialog === 'edit' && (
        <Modal title="Edit" level={2} onClose={go('details')}>
          form
        </Modal>
      )}
    </>
  );
}

const level = () => (history.state as { dialog?: number } | null)?.dialog ?? 0;
const click = (name: string) => {
  fireEvent.click(screen.getByRole('button', { name }));
};
const dialog = () => screen.queryByRole('dialog')?.getAttribute('aria-labelledby') && screen.getByRole('dialog').querySelector('h2')?.textContent;
/** Back or Forward, and the time for the page to follow. */
const travel = (delta: number) =>
  act(async () => {
    history.go(delta);
    await new Promise((resolve) => setTimeout(resolve, 60));
  });

beforeEach(() => {
  history.pushState(null, '', '/app/applications');
});

describe('Back, with a dialog open', () => {
  it('closes the dialog and stays on the page', async () => {
    renderWithI18n(<StrictMode><Page /></StrictMode>);
    click('open');
    expect(level()).toBe(1);
    await travel(-1);
    expect(dialog()).toBeUndefined();
    expect([location.pathname, level()]).toEqual(['/app/applications', 0]);
  });

  it('returns from the edit form to the details, then closes them', async () => {
    renderWithI18n(<StrictMode><Page /></StrictMode>);
    click('open');
    click('edit');
    expect(level()).toBe(2);
    await travel(-1);
    expect(dialog()).toBe('Details');
    await travel(-1);
    expect(dialog()).toBeUndefined();
    expect(level()).toBe(0);
  });

  it('leaves no entry behind when the dialog is closed another way', async () => {
    renderWithI18n(<StrictMode><Page /></StrictMode>);
    click('open');
    click('edit');
    click('Close');
    await waitFor(() => {
      expect(level()).toBe(1);
    });
    expect(dialog()).toBe('Details');
    click('Close');
    await waitFor(() => {
      expect(level()).toBe(0);
    });
  });

  it('keeps a dialog opened while the entry of the last one is being removed', async () => {
    renderWithI18n(<Page />);
    click('open');
    click('Close');
    click('open');
    await act(() => new Promise((resolve) => setTimeout(resolve, 60)));
    expect([dialog(), level()]).toEqual(['Details', 1]);
    await travel(-1);
    expect(dialog()).toBeUndefined();
  });

  it('does not close a dialog that is saving', async () => {
    renderWithI18n(<Page busy />);
    click('open');
    await travel(-1);
    expect([dialog(), level()]).toEqual(['Details', 1]);
  });

  it('does nothing on Forward once it is closed', async () => {
    renderWithI18n(<Page />);
    click('open');
    await travel(-1);
    await travel(1);
    expect([dialog(), level()]).toEqual([undefined, 0]);
  });
});
