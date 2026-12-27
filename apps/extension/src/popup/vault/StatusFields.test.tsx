import { today } from '@jobist/client';
import type { ApplicationStatus } from '@jobist/shared';
import { fireEvent, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { dateButton, pickDate } from '../../test-pick-date';
import { renderWithI18n } from '../../test-utils';
import { StatusFields } from './StatusFields';

function Form({ date }: { date: string }) {
  const [status, setStatus] = useState<ApplicationStatus>('applied');
  const [appliedAt, setAppliedAt] = useState(date);
  return <StatusFields status={status} onStatus={setStatus} appliedAt={appliedAt} onAppliedAt={setAppliedAt} />;
}
const day = (name: string) => screen.getByRole('button', { name });

describe('the calendar of the application date', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 2, 10, 12) });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('picks a day, then closes', () => {
    renderWithI18n(<Form date="2026-03-05" />);
    expect(dateButton()).toHaveAccessibleName('Applied on Mar 5, 2026');
    pickDate('2025-12-31');
    expect(dateButton()).toHaveAccessibleName('Applied on Dec 31, 2025');
    expect(dateButton()).toHaveFocus();
    expect(screen.queryByRole('group')).not.toBeInTheDocument();
  });

  it('does not go past today', () => {
    renderWithI18n(<Form date="" />);
    fireEvent.click(dateButton());
    expect(day('March 10, 2026')).toHaveFocus();
    expect(day('March 11, 2026')).toBeDisabled();
    expect(day('Next month')).toBeDisabled();
    fireEvent.keyDown(day('March 10, 2026'), { key: 'ArrowRight' });
    expect(day('March 10, 2026')).toHaveFocus();
  });

  it('leaves the focus on the arrows between months', () => {
    renderWithI18n(<Form date="2026-03-05" />);
    fireEvent.click(dateButton());
    day('Previous month').focus();
    fireEvent.click(day('Previous month'));
    day('Next month').focus();
    fireEvent.click(day('Next month'));
    expect(day('March 5, 2026')).not.toHaveFocus();
  });

  it('is used with the keyboard, and Escape only closes the calendar', () => {
    renderWithI18n(<Form date="2026-03-05" />);
    fireEvent.click(dateButton());
    fireEvent.keyDown(day('March 5, 2026'), { key: 'ArrowUp' });
    expect(day('February 26, 2026')).toHaveFocus();
    // False: the browser is kept from closing the popup.
    expect(fireEvent.keyDown(day('February 26, 2026'), { key: 'Escape' })).toBe(false);
    expect(screen.queryByRole('group')).not.toBeInTheDocument();
    expect(dateButton()).toHaveFocus();
  });

  it('can be set to today, or cleared', () => {
    renderWithI18n(<Form date="2026-03-05" />);
    fireEvent.click(dateButton());
    fireEvent.click(day('Clear'));
    expect(dateButton()).toHaveAccessibleName('Applied on Pick a date');
    fireEvent.click(dateButton());
    fireEvent.click(day('Today'));
    expect(today()).toBe('2026-03-10');
    expect(dateButton()).toHaveAccessibleName('Applied on Mar 10, 2026');
  });
});
