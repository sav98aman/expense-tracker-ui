import { DEFAULT_LANGUAGE, DEFAULT_LANGUAGE_MODE, getLanguageMeta, normalizeLanguageMode } from './languages';
import { EN_TRANSLATIONS } from './translations/en';
import { REGIONAL_TRANSLATIONS } from './translations/indic';

/**
 * Resolve a translation key with mode-aware fallback chain:
 *   selected[mode] -> selected.full -> selected.mixed -> en -> key
 */
export function translate(key, params = {}, language = DEFAULT_LANGUAGE, mode = DEFAULT_LANGUAGE_MODE) {
  const safeLang = language || DEFAULT_LANGUAGE;
  const resolvedMode = normalizeLanguageMode(safeLang, mode);
  const langPack = REGIONAL_TRANSLATIONS[safeLang];

  // Basic pluralization support (key_one / key_other)
  let lookupKey = key;
  if (params && typeof params.count === 'number') {
    const pluralSuffix = params.count === 1 ? '_one' : '_other';
    const candidateKey = `${key}${pluralSuffix}`;
    if (
      (langPack?.[resolvedMode] && candidateKey in langPack[resolvedMode]) ||
      (langPack?.full && candidateKey in langPack.full) ||
      candidateKey in EN_TRANSLATIONS
    ) {
      lookupKey = candidateKey;
    }
  }

  let template =
    langPack?.[resolvedMode]?.[lookupKey] ??
    langPack?.full?.[lookupKey] ??
    langPack?.mixed?.[lookupKey] ??
    EN_TRANSLATIONS[lookupKey] ??
    key;

  if (params && typeof template === 'string') {
    Object.keys(params).forEach((k) => {
      template = template.replace(new RegExp(`\\{\\{${k}\\}\\}`, 'g'), String(params[k]));
    });
  }
  return template;
}

export function formatLocaleNumber(value, language = DEFAULT_LANGUAGE, options = {}) {
  const meta = getLanguageMeta(language);
  try {
    return new Intl.NumberFormat(meta.locale || 'en-IN', options).format(Number(value) || 0);
  } catch {
    return String(Number(value) || 0);
  }
}

export function formatLocalePercent(value, language = DEFAULT_LANGUAGE) {
  return `${formatLocaleNumber(Math.round(Number(value) || 0), language)}%`;
}

export function formatLocaleDate(dateInput, language = DEFAULT_LANGUAGE, options = { day: 'numeric', month: 'short' }) {
  const meta = getLanguageMeta(language);
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(d.getTime())) return String(dateInput || '');
  try {
    return d.toLocaleDateString(meta.locale || 'en-IN', options);
  } catch {
    return d.toISOString().slice(0, 10);
  }
}
