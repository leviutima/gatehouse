export const supportedLanguages = ['pt-BR', 'en'] as const

export type Language = (typeof supportedLanguages)[number]

export const fallbackLanguage: Language = 'pt-BR'

export const languageStorageKey = 'gatehouse.language'

export const languageNames: Record<Language, string> = {
  'pt-BR': 'Português (Brasil)',
  en: 'English',
}

export const languageShortNames: Record<Language, string> = {
  'pt-BR': 'PT',
  en: 'EN',
}

export function isLanguage(value: unknown): value is Language {
  return supportedLanguages.some((language) => language === value)
}

export function matchLanguage(tag: string | null | undefined): Language | undefined {
  const wanted = tag?.trim().toLowerCase()
  if (!wanted) {
    return undefined
  }
  const exact = supportedLanguages.find((language) => language.toLowerCase() === wanted)
  if (exact) {
    return exact
  }
  const base = wanted.split(/[-_]/)[0]
  return supportedLanguages.find(
    (language) => language.toLowerCase().split('-')[0] === base,
  )
}

export function resolveLanguage(
  saved: string | null | undefined,
  browserLanguages: readonly string[],
): Language {
  if (isLanguage(saved)) {
    return saved
  }
  for (const tag of browserLanguages) {
    const match = matchLanguage(tag)
    if (match) {
      return match
    }
  }
  return fallbackLanguage
}
