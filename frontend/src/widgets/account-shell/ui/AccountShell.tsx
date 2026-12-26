import { buttonVariants } from '@leviutima/ds'
import { useEffect } from 'react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { SignOutButton } from '@/features/sign-out'
import { LanguageSwitcher } from '@/features/switch-language'
import { BrandMark } from '@/shared/ui'

interface AccountShellProps {
  consoleHref?: string
  children: ReactNode
}

export function AccountShell({ consoleHref, children }: AccountShellProps) {
  const { t } = useTranslation()
  const title = t('account.documentTitle')

  useEffect(() => {
    document.title = title
  }, [title])

  return (
    <div className="min-h-dvh bg-background">
      <header className="sticky top-0 z-30 border-b border-border bg-background/90 backdrop-blur">
        <div className="mx-auto flex h-14 w-full max-w-5xl items-center gap-3 px-4 md:px-8">
          <span className="flex min-w-0 items-center gap-2 text-sm font-semibold">
            <BrandMark />
            <span className="truncate">{t('account.title')}</span>
          </span>
          <span className="ml-auto flex shrink-0 items-center">
            {consoleHref && (
              <a href={consoleHref} className={buttonVariants({ variant: 'ghost', size: 'sm' })}>
                <span className="sm:hidden">{t('common.console')}</span>
                <span className="hidden sm:inline">{t('common.adminConsole')}</span>
              </a>
            )}
            <LanguageSwitcher />
            <SignOutButton />
          </span>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl px-4 py-8 md:px-8">{children}</main>
    </div>
  )
}
