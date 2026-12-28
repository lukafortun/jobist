import { fireEvent, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getTheme, setTheme } from './lib/theme';
import { renderWithI18n, smallScreen } from './test-utils';
import { ThemeToggle } from './ThemeToggle';

const click = (name: string) => {
  fireEvent.click(screen.getByRole('button', { name }));
};

beforeEach(() => {
  setTheme('system');
  vi.restoreAllMocks();
});

describe('ThemeToggle', () => {
  it('switches to dark, then follows the system again', () => {
    renderWithI18n(<ThemeToggle />);
    click('Switch to dark mode');
    expect(getTheme()).toBe('dark');
    click('Switch to light mode');
    expect(getTheme()).toBe('system');
  });

  it('switches to light on a dark system', () => {
    // Every media query matches, "dark" included.
    smallScreen();
    renderWithI18n(<ThemeToggle />);
    click('Switch to light mode');
    expect(getTheme()).toBe('light');
  });

  it('shows a change made elsewhere on the page', () => {
    renderWithI18n(
      <>
        <ThemeToggle />
        <ThemeToggle />
      </>,
    );
    screen
      .getAllByRole('button')
      .slice(0, 1)
      .forEach((button) => {
        fireEvent.click(button);
      });
    expect(screen.getAllByRole('button', { name: 'Switch to light mode' })).toHaveLength(2);
  });
});
