export { env } from './env/env.ts'
export { i18n } from './i18n/instance/i18n.ts'
export {
  fallbackLanguage,
  isLanguage,
  languageNames,
  languageShortNames,
  languageStorageKey,
  resolveLanguage,
  supportedLanguages,
} from './i18n/languages/languages.ts'
export type { Language } from './i18n/languages/languages.ts'
export { translateMessage, validationKey } from './i18n/messages/messages.ts'
export type { ValidationKey } from './i18n/messages/messages.ts'
export { resources } from './i18n/resources/resources.ts'
export type { Messages } from './i18n/resources/resources.ts'
