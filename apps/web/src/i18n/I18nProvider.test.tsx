import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LOCALE_STORAGE_KEY } from './config';
import { I18nProvider } from './I18nProvider';
import { useI18n } from './useI18n';

function Probe() {
  const { locale, setLocale, formatNumber } = useI18n();
  return (
    <>
      <p data-testid="locale">{locale}</p>
      <p data-testid="number">{formatNumber(1234.5)}</p>
      <button
        type="button"
        onClick={() => {
          setLocale('en');
        }}
      >
        English
      </button>
    </>
  );
}

const browserLanguages = (languages: string[]) => {
  vi.spyOn(navigator, 'languages', 'get').mockReturnValue(languages);
};

beforeEach(() => {
  localStorage.clear();
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe('I18nProvider', () => {
  it('uses the first supported browser language', () => {
    browserLanguages(['de-DE', 'en-US', 'fr-FR']);
    render(<I18nProvider><Probe /></I18nProvider>);
    expect(screen.getByTestId('locale')).toHaveTextContent('en');
    expect(document.documentElement.lang).toBe('en');
  });

  it('falls back to English when no browser language is supported', () => {
    browserLanguages(['de-DE']);
    render(<I18nProvider><Probe /></I18nProvider>);
    expect(screen.getByTestId('locale')).toHaveTextContent('en');
  });

  it('prefers the saved choice over the browser language', () => {
    browserLanguages(['en-US']);
    localStorage.setItem(LOCALE_STORAGE_KEY, 'fr');
    render(<I18nProvider><Probe /></I18nProvider>);
    expect(screen.getByTestId('locale')).toHaveTextContent('fr');
  });

  it('saves a change and applies it to <html lang> and formatters', () => {
    browserLanguages(['fr-FR']);
    render(<I18nProvider><Probe /></I18nProvider>);
    expect(screen.getByTestId('number').textContent).toMatch(/^1\s234,5$/);

    act(() => {
      screen.getByRole('button', { name: 'English' }).click();
    });
    expect(screen.getByTestId('locale')).toHaveTextContent('en');
    expect(screen.getByTestId('number')).toHaveTextContent('1,234.5');
    expect(localStorage.getItem(LOCALE_STORAGE_KEY)).toBe('en');
    expect(document.documentElement.lang).toBe('en');
  });

  it('follows a change made in another tab', () => {
    browserLanguages(['fr-FR']);
    render(<I18nProvider><Probe /></I18nProvider>);
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: LOCALE_STORAGE_KEY, newValue: 'en' }));
    });
    expect(screen.getByTestId('locale')).toHaveTextContent('en');
  });

  it('refuses to be used outside the provider', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(() => render(<Probe />)).toThrow('useI18n must be used under <I18nProvider>');
  });
});
