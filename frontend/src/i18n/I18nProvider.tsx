import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { I18nContext, translateDomainLabel } from './I18nContext';
import { dictionaries, type Locale, type TranslationKey } from './translations';

const STORAGE_KEY = 'visualmemory-locale';

function getInitialLocale(): Locale {
  if (typeof window === 'undefined') return 'pt-BR';
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === 'en' || saved === 'pt-BR') return saved;
  } catch {
    // Ignore storage errors
  }
  return 'pt-BR';
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(getInitialLocale);

  useEffect(() => {
    document.documentElement.lang = locale;
    try {
      window.localStorage.setItem(STORAGE_KEY, locale);
    } catch {
      // Ignore storage errors
    }
  }, [locale]);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
  }, []);

  const toggleLocale = useCallback(() => {
    setLocaleState((current) => (current === 'pt-BR' ? 'en' : 'pt-BR'));
  }, []);

  const t = useCallback(
    (key: TranslationKey) => dictionaries[locale][key] ?? dictionaries['pt-BR'][key],
    [locale],
  );

  const tr = useCallback(
    (pt: string, en: string) => (locale === 'en' ? en : pt),
    [locale],
  );

  const translateStatus = useCallback(
    (status: string) => translateDomainLabel(status, locale),
    [locale],
  );

  const value = useMemo(
    () => ({
      locale,
      setLocale,
      toggleLocale,
      t,
      tr,
      translateStatus,
      steamLanguage: (locale === 'en' ? 'english' : 'brazilian') as 'brazilian' | 'english',
      excalidrawLangCode: (locale === 'en' ? 'en' : 'pt-BR') as 'pt-BR' | 'en',
    }),
    [locale, setLocale, toggleLocale, t, tr, translateStatus],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}
