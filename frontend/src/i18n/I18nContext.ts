import { createContext } from 'react';
import { dictionaries, type Locale, type TranslationKey } from './translations';

const STATUS_EN_MAP: Record<string, string> = {
  Todos: 'All',
  Todas: 'All',
  'Na biblioteca': 'In Library',
  'Quero Jogar': 'Want to Play',
  Jogando: 'Playing',
  Zerado: 'Completed',
  Platinado: 'Platinized',
  Abandonado: 'Dropped',
  'Em Espera': 'On Hold',
  'Em Pausa': 'On Hold',
  'Sem Loja': 'No Store',
  'Sem Status': 'No Status',
  'Físico': 'Physical',
  Outro: 'Other',
};

export function translateDomainLabel(value: string, locale: Locale): string {
  if (locale !== 'en') return value;
  return STATUS_EN_MAP[value] ?? value;
}

export interface I18nContextValue {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  toggleLocale: () => void;
  t: (key: TranslationKey) => string;
  tr: (pt: string, en: string) => string;
  translateStatus: (status: string) => string;
  steamLanguage: 'brazilian' | 'english';
  excalidrawLangCode: 'pt-BR' | 'en';
}

export const defaultI18nValue: I18nContextValue = {
  locale: 'pt-BR',
  setLocale: () => {},
  toggleLocale: () => {},
  t: (key) => dictionaries['pt-BR'][key],
  tr: (pt) => pt,
  translateStatus: (status) => status,
  steamLanguage: 'brazilian',
  excalidrawLangCode: 'pt-BR',
};

export const I18nContext = createContext<I18nContextValue>(defaultI18nValue);
