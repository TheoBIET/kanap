import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import en from './en.json';
import fr from './fr.json';

export const SUPPORTED_LOCALES = ['fr', 'en'] as const;
export type Locale = (typeof SUPPORTED_LOCALES)[number];

function isLocale(value: string): value is Locale {
  return (SUPPORTED_LOCALES as readonly string[]).includes(value);
}

/** The saved locale wins; otherwise French on French systems, English elsewhere. */
export function resolveLocale(saved: string | null | undefined, systemLanguage: string): Locale {
  const normalized = saved?.slice(0, 2).toLowerCase();
  if (normalized && isLocale(normalized)) {
    return normalized;
  }
  return systemLanguage.toLowerCase().startsWith('fr') ? 'fr' : 'en';
}

function syncDocumentLanguage(language: string) {
  document.documentElement.lang = language;
}

i18n.on('languageChanged', syncDocumentLanguage);

i18n.use(initReactI18next).init({
  resources: {
    fr: { translation: fr },
    en: { translation: en },
  },
  lng: resolveLocale(null, navigator.language),
  fallbackLng: 'en',
  interpolation: {
    escapeValue: false,
  },
});

syncDocumentLanguage(i18n.language);

export default i18n;
