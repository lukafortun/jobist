import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { vi } from 'vitest';
import { I18nProvider, type Locale } from './i18n';

/** Renders under the i18n provider, in English unless told otherwise. */
export const renderWithI18n = (ui: ReactElement, locale: Locale = 'en') =>
  render(<I18nProvider initialLocale={locale}>{ui}</I18nProvider>);

/** Makes every media query match, as on a small screen. Undone by `vi.restoreAllMocks()`. */
export const smallScreen = () => {
  const listen = () => undefined;
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (media) => ({ media, matches: true, addEventListener: listen, removeEventListener: listen }) as unknown as MediaQueryList,
  );
};
