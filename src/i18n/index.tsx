import { createContext, useContext, type ReactNode } from 'react';
import { useLocales } from 'expo-localization';
import { tr, type Dict } from './tr';
import { en } from './en';
import { es } from './es';
import { useSettings } from '../store/settings';

const DICTS = { tr, en, es };
export type Lang = keyof typeof DICTS;
export const LANGS: Lang[] = ['tr', 'en', 'es'];

interface I18n {
  lang: Lang;
  t: Dict;
  /** null = telefonun dilini izle */
  setLang: (lang: Lang | null) => void;
}

const Context = createContext<I18n | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const { settings, update } = useSettings();
  const chosen = settings.lang;
  const setLang = (next: Lang | null) => update({ lang: next });
  const device = useLocales()[0]?.languageCode;
  const lang: Lang = chosen ?? LANGS.find((l) => l === device) ?? 'en';
  return <Context.Provider value={{ lang, t: DICTS[lang], setLang }}>{children}</Context.Provider>;
}

export function useI18n(): I18n {
  const value = useContext(Context);
  if (!value) throw new Error('I18nProvider eksik');
  return value;
}
