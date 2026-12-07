import { Languages } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import {
  fallbackLanguage,
  isLanguage,
  languageNames,
  languageShortNames,
  supportedLanguages,
} from '@/shared/config'

export function LanguageSwitcher() {
  const { t, i18n } = useTranslation()
  const current = isLanguage(i18n.resolvedLanguage) ? i18n.resolvedLanguage : fallbackLanguage

  return (
    <span className="relative inline-flex h-8 shrink-0 items-center gap-1 rounded-md px-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-subtle-hover hover:text-foreground has-focus-visible:text-foreground has-focus-visible:outline-2 has-focus-visible:outline-offset-1 has-focus-visible:outline-foreground">
      <Languages aria-hidden className="size-3.5" strokeWidth={1.75} />
      <span aria-hidden>{languageShortNames[current]}</span>
      <select
        aria-label={t('shell.language')}
        value={current}
        onChange={(event) => void i18n.changeLanguage(event.target.value)}
        className="absolute inset-0 cursor-pointer appearance-none opacity-0 focus:outline-none"
      >
        {supportedLanguages.map((language) => (
          <option key={language} value={language} lang={language}>
            {languageNames[language]}
          </option>
        ))}
      </select>
    </span>
  )
}
