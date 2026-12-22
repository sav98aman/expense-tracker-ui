import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { Platform } from 'react-native';
import {
  DEFAULT_LANGUAGE,
  DEFAULT_LANGUAGE_MODE,
  getLanguageMeta,
  normalizeLanguageMode,
} from './languages';
import {
  formatLocaleDate,
  formatLocaleNumber,
  formatLocalePercent,
  translate,
} from './index';

const STORAGE_LANG_KEY = 'finley_preferred_language_v1';
const STORAGE_MODE_KEY = 'finley_language_mode_v1';

function readCached(key, fallback) {
  try {
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage.getItem(key) || fallback;
    }
  } catch {
    // ignore storage errors
  }
  return fallback;
}

function writeCached(key, value) {
  try {
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(key, value);
    }
  } catch {
    // ignore storage errors
  }
}

const I18nContext = createContext({
  language: DEFAULT_LANGUAGE,
  languageMode: DEFAULT_LANGUAGE_MODE,
  meta: getLanguageMeta(DEFAULT_LANGUAGE),
  t: (key, params) => translate(key, params, DEFAULT_LANGUAGE, DEFAULT_LANGUAGE_MODE),
  setLanguagePreference: () => {},
  syncFromSettings: () => {},
  formatNumber: (v, opts) => formatLocaleNumber(v, DEFAULT_LANGUAGE, opts),
  formatPercent: (v) => formatLocalePercent(v, DEFAULT_LANGUAGE),
  formatDate: (d, opts) => formatLocaleDate(d, DEFAULT_LANGUAGE, opts),
});

export function I18nProvider({ children }) {
  const [language, setLanguage] = useState(() => readCached(STORAGE_LANG_KEY, DEFAULT_LANGUAGE));
  const [languageMode, setLanguageMode] = useState(() =>
    normalizeLanguageMode(
      readCached(STORAGE_LANG_KEY, DEFAULT_LANGUAGE),
      readCached(STORAGE_MODE_KEY, DEFAULT_LANGUAGE_MODE)
    )
  );

  const setLanguagePreference = useCallback((nextLang, nextMode) => {
    const safeLang = nextLang || DEFAULT_LANGUAGE;
    const safeMode = normalizeLanguageMode(safeLang, nextMode);
    setLanguage(safeLang);
    setLanguageMode(safeMode);
    writeCached(STORAGE_LANG_KEY, safeLang);
    writeCached(STORAGE_MODE_KEY, safeMode);
  }, []);

  const syncFromSettings = useCallback((settings) => {
    if (!settings) return;
    const remoteLang = settings.PreferredLanguage;
    const remoteMode = settings.LanguageMode;
    if (remoteLang) {
      setLanguagePreference(remoteLang, remoteMode || DEFAULT_LANGUAGE_MODE);
    }
  }, [setLanguagePreference]);

  const value = useMemo(() => {
    const meta = getLanguageMeta(language);
    return {
      language,
      languageMode,
      meta,
      t: (key, params) => translate(key, params, language, languageMode),
      setLanguagePreference,
      syncFromSettings,
      formatNumber: (v, opts) => formatLocaleNumber(v, language, opts),
      formatPercent: (v) => formatLocalePercent(v, language),
      formatDate: (d, opts) => formatLocaleDate(d, language, opts),
    };
  }, [language, languageMode, setLanguagePreference, syncFromSettings]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  return useContext(I18nContext);
}
