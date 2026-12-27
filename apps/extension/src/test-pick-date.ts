import { fireEvent, screen } from '@testing-library/react';
import { formatDate } from './popup/vault/date';

/** The button that shows the application date and opens the calendar. */
export const dateButton = () => screen.getByRole('button', { name: /^Applied on/ });

/** Picks a past day in the calendar, going back as many months as needed. */
export function pickDate(date: string) {
  fireEvent.click(dateButton());
  const name = formatDate(date, 'en', { dateStyle: 'long' });
  for (let i = 0; i < 600 && !screen.queryByRole('button', { name }); i++) {
    fireEvent.click(screen.getByRole('button', { name: 'Previous month' }));
  }
  fireEvent.click(screen.getByRole('button', { name }));
}
