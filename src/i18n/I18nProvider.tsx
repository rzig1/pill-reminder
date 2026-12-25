import AsyncStorage from '@react-native-async-storage/async-storage';
import { getLocales } from 'expo-localization';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { translations, type Language, type Strings } from './translations';

const STORAGE_KEY = 'pillreminder.language';

type I18nValue = {
  language: Language;
  /** BCP 47 locale used for date/time formatting */
  locale: string;
  t: Strings;
  setLanguage: (lang: Language) => void;
  ready: boolean;
};

const I18nContext = createContext<I18nValue | null>(null);

function deviceLanguage(): Language {
  const code = getLocales()[0]?.languageCode;
  return code === 'fr' ? 'fr' : 'en';
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [language, setLang] = useState<Language>(deviceLanguage);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((stored) => {
        if (stored === 'en' || stored === 'fr') setLang(stored);
      })
      .finally(() => setReady(true));
  }, []);

  const setLanguage = useCallback((lang: Language) => {
    setLang(lang);
    AsyncStorage.setItem(STORAGE_KEY, lang).catch(() => {});
  }, []);

  const value = useMemo<I18nValue>(
    () => ({
      language,
      locale: language === 'fr' ? 'fr-FR' : 'en-US',
      t: translations[language],
      setLanguage,
      ready,
    }),
    [language, setLanguage, ready],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside I18nProvider');
  return ctx;
}
