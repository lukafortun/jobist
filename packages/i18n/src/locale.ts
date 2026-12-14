/** Finds and keeps the user's language, among the locales an app supports. */
export const createLocaleStore = <L extends string>(locales: readonly L[], defaultLocale: L, storageKey: string) => {
  const parse = (value: unknown): L | null => locales.find((locale) => locale === value) ?? null;

  return {
    parse,
    /** The saved choice, else the first browser language we support (`fr-CA` → `fr`), else the default. */
    detect: (): L => {
      const saved = parse(localStorage.getItem(storageKey));
      if (saved) return saved;
      for (const language of navigator.languages) {
        const supported = parse(language.toLowerCase().split('-')[0]);
        if (supported) return supported;
      }
      return defaultLocale;
    },
    save: (locale: L) => {
      localStorage.setItem(storageKey, locale);
    },
  };
};
