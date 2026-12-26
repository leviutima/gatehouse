import { Badge } from '@leviutima/ds'
import { useTranslation } from 'react-i18next'
import type { Account } from '@/entities/account'
import { formatDate } from '@/shared/lib/date-time'
import { Avatar } from '@/shared/ui'

interface AccountHeaderProps {
  account: Account
}

export function AccountHeader({ account }: AccountHeaderProps) {
  const { t, i18n } = useTranslation()
  const title = account.name ?? account.username
  const identifiers = [account.username, account.email].filter(
    (value, index, all) => value !== title && all.indexOf(value) === index,
  )

  return (
    <header className="surface-raised relative isolate mb-6 overflow-hidden rounded-xl border border-border">
      <div aria-hidden className="hero-backdrop pointer-events-none absolute inset-0 -z-10" />
      <div className="flex items-center gap-4 p-5 md:gap-6 md:p-8">
        <Avatar name={title} size="lg" />
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight break-words text-foreground">
            {title}
          </h1>
          {identifiers.length > 0 && (
            <p className="mt-0.5 text-sm break-all text-muted-foreground">
              {identifiers.join(' · ')}
            </p>
          )}
          <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-muted-foreground">
            <Badge variant="outline">{account.realmDisplayName}</Badge>
            {t('account.since', { date: formatDate(account.createdAt, { locale: i18n.language }) })}
          </p>
        </div>
      </div>
    </header>
  )
}
