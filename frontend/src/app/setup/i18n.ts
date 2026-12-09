import { initReactI18next } from 'react-i18next'
import {
  fallbackLanguage,
  i18n,
  languageStorageKey,
  resolveLanguage,
  resources,
  supportedLanguages,
} from '@/shared/config'

function savedLanguage(): string | null {
  try {
    return window.localStorage.getItem(languageStorageKey)
  } catch {
    return null
  }
}

function saveLanguage(language: string) {
  try {
    window.localStorage.setItem(languageStorageKey, language)
  } catch {
    return
  }
}

function browserLanguages(): readonly string[] {
  return navigator.languages?.length ? navigator.languages : [navigator.language]
}

void i18n.use(initReactI18next).init({
  resources,
  lng: resolveLanguage(savedLanguage(), browserLanguages()),
  fallbackLng: fallbackLanguage,
  supportedLngs: [...supportedLanguages],
  load: 'currentOnly',
  interpolation: { escapeValue: false },
  initAsync: false,
})

document.documentElement.lang = i18n.language

i18n.on('languageChanged', (language) => {
  document.documentElement.lang = language
  saveLanguage(language)
})

export { i18n }
