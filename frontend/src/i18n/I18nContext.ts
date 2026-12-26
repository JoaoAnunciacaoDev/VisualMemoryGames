import { createContext } from 'react';
import { dictionaries, type Locale, type TranslationKey } from './translations';

export interface I18nContextValue {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  toggleLocale: () => void;
  t: (key: TranslationKey) => string;
  steamLanguage: 'brazilian' | 'english';
  excalidrawLangCode: 'pt-BR' | 'en';
}

export const defaultI18nValue: I18nContextValue = {
  locale: 'pt-BR',
  setLocale: () => {},
  toggleLocale: () => {},
  t: (key) => dictionaries['pt-BR'][key],
  steamLanguage: 'brazilian',
  excalidrawLangCode: 'pt-BR',
};

export const I18nContext = createContext<I18nContextValue>(defaultI18nValue);
