import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { I18nProvider, type Locale } from './i18n';

/** Renders under the i18n provider, in English unless told otherwise. */
export const renderWithI18n = (ui: ReactElement, locale: Locale = 'en') =>
  render(<I18nProvider initialLocale={locale}>{ui}</I18nProvider>);
