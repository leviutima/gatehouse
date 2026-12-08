import { en } from '../locales/en/index.ts'
import { ptBR } from '../locales/pt-BR/index.ts'
import type { Language } from '../languages/languages.ts'

export type Messages = typeof ptBR

export const resources = {
  'pt-BR': { translation: ptBR },
  en: { translation: en },
} satisfies Record<Language, { translation: Messages }>

declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'translation'
    resources: { translation: Messages }
  }
}
