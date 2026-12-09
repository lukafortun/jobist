import { useContext } from 'react';
import { I18nContext } from './context';

/** The current locale, `t()` and locale-aware formatters. Must be used under `<I18nProvider>`. */
export const useI18n = () => {
  const i18n = useContext(I18nContext);
  if (!i18n) throw new Error('useI18n must be used under <I18nProvider>');
  return i18n;
};
