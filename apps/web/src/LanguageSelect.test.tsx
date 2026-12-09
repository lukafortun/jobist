import { fireEvent, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { LanguageSelect } from './LanguageSelect';
import { renderWithI18n } from './test-utils';

beforeEach(() => {
  localStorage.clear();
});

describe('LanguageSelect', () => {
  it('opens with the keyboard, moves with arrows and picks with Enter', () => {
    renderWithI18n(<LanguageSelect />);
    const button = screen.getByRole('button', { name: 'Language English' });
    fireEvent.keyDown(button, { key: 'ArrowDown' });
    const list = screen.getByRole('listbox', { name: 'Language' });
    expect(list).toHaveFocus();
    expect(screen.getByRole('option', { name: 'English' })).toHaveAttribute('aria-selected', 'true');

    fireEvent.keyDown(list, { key: 'ArrowDown' });
    fireEvent.keyDown(list, { key: 'Enter' });
    expect(screen.getByRole('button', { name: 'Langue Français' })).toHaveFocus();
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('closes with Escape or a click outside, without changing the language', () => {
    renderWithI18n(<LanguageSelect />);
    const button = screen.getByRole('button', { name: 'Language English' });
    fireEvent.click(button);
    fireEvent.keyDown(screen.getByRole('listbox'), { key: 'Escape' });
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(button).toHaveFocus();

    fireEvent.click(button);
    fireEvent.pointerDown(document.body);
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Language English' })).toBeInTheDocument();
  });
});
