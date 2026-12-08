import i18next from 'i18next'
import type { Language } from '../languages/languages.ts'
import { resources } from '../resources/resources.ts'

export function testI18n(lng: Language) {
  const instance = i18next.createInstance()
  void instance.init({
    lng,
    resources,
    fallbackLng: 'pt-BR',
    interpolation: { escapeValue: false },
    initAsync: false,
  })
  return instance
}
