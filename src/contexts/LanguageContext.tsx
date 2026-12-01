import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AppLanguage, TranslationId } from '../types';
import type { TranslationStrings } from '../locales/types';
import { UZ_LAT_STRINGS } from '../locales/uz_lat';

export type { TranslationStrings };

export interface LanguageOptionMeta {
  id: AppLanguage;
  shortCode: string;
  label: string;
  nativeLabel: string;
  defaultTranslation: TranslationId;
}

export const LANGUAGE_OPTIONS: LanguageOptionMeta[] = [
  {
    id: 'uz_lat',
    shortCode: "O'Z",
    label: "O'zbekcha (Lotin)",
    nativeLabel: "O'zbekcha (Lotin)",
    defaultTranslation: 'uz_mansur',
  },
  {
    id: 'uz_cyr',
    shortCode: 'ЎЗ',
    label: 'Ўзбекча (Кирилл)',
    nativeLabel: 'Ўзбекча (Кирилл)',
    defaultTranslation: 'uz_cyr',
  },
  {
    id: 'en',
    shortCode: 'EN',
    label: 'English',
    nativeLabel: 'English',
    defaultTranslation: 'en_sahih',
  },
  {
    id: 'ru',
    shortCode: 'РУ',
    label: 'Русский',
    nativeLabel: 'Русский',
    defaultTranslation: 'ru_kuliev',
  },
];

const loadedDictionaries: Partial<Record<AppLanguage, TranslationStrings>> = {
  uz_lat: UZ_LAT_STRINGS,
};

const inFlightLoads: Partial<Record<AppLanguage, Promise<TranslationStrings>>> = {};

/**
 * Dynamically loads a non-default UI translation chunk once and caches it in memory.
 */
export async function preloadLanguageDictionary(lang: AppLanguage): Promise<TranslationStrings> {
  const existing = loadedDictionaries[lang];
  if (existing) return existing;

  const pending = inFlightLoads[lang];
  if (pending) return pending;

  const loader = (async (): Promise<TranslationStrings> => {
    try {
      if (lang === 'uz_cyr') {
        const mod = await import('../locales/uz_cyr');
        loadedDictionaries.uz_cyr = mod.UZ_CYR_STRINGS;
        return mod.UZ_CYR_STRINGS;
      }
      if (lang === 'en') {
        const mod = await import('../locales/en');
        loadedDictionaries.en = mod.EN_STRINGS;
        return mod.EN_STRINGS;
      }
      if (lang === 'ru') {
        const mod = await import('../locales/ru');
        loadedDictionaries.ru = mod.RU_STRINGS;
        return mod.RU_STRINGS;
      }
    } finally {
      delete inFlightLoads[lang];
    }
    return UZ_LAT_STRINGS;
  })();

  inFlightLoads[lang] = loader;
  return loader;
}

const WEEKDAYS: Record<AppLanguage, string[]> = {
  uz_lat: ['Yak', 'Dush', 'Sesh', 'Chor', 'Pay', 'Jum', 'Shan'],
  uz_cyr: ['Якш', 'Душ', 'Сеш', 'Чор', 'Пай', 'Жум', 'Шан'],
  en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  ru: ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'],
};

const MONTHS: Record<AppLanguage, string[]> = {
  uz_lat: ['Yan', 'Fev', 'Mar', 'Apr', 'May', 'Iyun', 'Iyul', 'Avg', 'Sen', 'Okt', 'Noy', 'Dek'],
  uz_cyr: ['Янв', 'Фев', 'Мар', 'Апр', 'Май', 'Июн', 'Июл', 'Авг', 'Сен', 'Окт', 'Ноя', 'Дек'],
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  ru: ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'],
};

const FULL_WEEKDAYS: Record<AppLanguage, string[]> = {
  uz_lat: ['Yakshanba', 'Dushanba', 'Seshanba', 'Chorshanba', 'Payshanba', 'Juma', 'Shanba'],
  uz_cyr: ['Якшанба', 'Душанба', 'Сешанба', 'Чоршанба', 'Пайшанба', 'Жума', 'Шанба'],
  en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
  ru: ['Воскресенье', 'Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота'],
};

const FULL_MONTHS: Record<AppLanguage, string[]> = {
  uz_lat: ['Yanvar', 'Fevral', 'Mart', 'Aprel', 'May', 'Iyun', 'Iyul', 'Avgust', 'Sentabr', 'Oktabr', 'Noyabr', 'Dekabr'],
  uz_cyr: ['Январ', 'Феврал', 'Март', 'Апрел', 'Май', 'Июн', 'Июл', 'Август', 'Сентябр', 'Октябр', 'Ноябр', 'Декабр'],
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  ru: ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'],
};

export function formatGregorianDate(date: Date, lang: AppLanguage): string {
  const wd = WEEKDAYS[lang][date.getDay()];
  const day = date.getDate();
  const mon = MONTHS[lang][date.getMonth()];
  return lang === 'en' ? `${wd}, ${mon} ${day}` : `${wd}, ${day} ${mon}`;
}

export function formatFullGregorianDate(date: Date, lang: AppLanguage): string {
  const wd = FULL_WEEKDAYS[lang][date.getDay()];
  const day = date.getDate();
  const mon = FULL_MONTHS[lang][date.getMonth()];
  return lang === 'en' ? `${wd}, ${mon} ${day}` : `${wd}, ${day} ${mon}`;
}

interface LanguageContextValue {
  language: AppLanguage;
  setLanguage: (lang: AppLanguage) => void;
  meta: LanguageOptionMeta;
  t: TranslationStrings;
}

const LanguageContext = createContext<LanguageContextValue | undefined>(undefined);

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<AppLanguage>(() => {
    try {
      const saved = localStorage.getItem('nq_language');
      if (saved === 'uz_lat' || saved === 'uz_cyr' || saved === 'en' || saved === 'ru') {
        return saved;
      }
    } catch {
      // Ignore storage error
    }
    return 'uz_lat';
  });
  const [, setDictTick] = useState(0);
  const pendingLangRef = useRef<AppLanguage>(language);

  useEffect(() => {
    pendingLangRef.current = language;
    if (!loadedDictionaries[language]) {
      void preloadLanguageDictionary(language).then(() => {
        if (pendingLangRef.current === language) {
          setDictTick((n) => n + 1);
        }
      });
    }
  }, [language]);

  const setLanguage = useCallback((next: AppLanguage) => {
    pendingLangRef.current = next;
    try {
      localStorage.setItem('nq_language', next);
    } catch {
      // Ignore storage error
    }
    if (loadedDictionaries[next]) {
      setLanguageState(next);
      return;
    }
    void preloadLanguageDictionary(next)
      .then(() => {
        if (pendingLangRef.current === next) {
          setLanguageState(next);
          setDictTick((n) => n + 1);
        }
      })
      .catch(() => {
        if (pendingLangRef.current === next) {
          setLanguageState(next);
        }
      });
  }, []);

  const meta = LANGUAGE_OPTIONS.find((opt) => opt.id === language) || LANGUAGE_OPTIONS[0];
  const t = loadedDictionaries[language] || UZ_LAT_STRINGS;

  return (
    <LanguageContext.Provider value={{ language, setLanguage, meta, t }}>
      {children}
    </LanguageContext.Provider>
  );
};

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return ctx;
}
