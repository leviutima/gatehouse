import { useTranslation } from 'react-i18next'
import { accountPath } from '@/entities/session'
import { CopyButton, SettingsSection } from '@/shared/ui'

interface AccountAddressProps {
  realm: string
}

export function AccountAddress({ realm }: AccountAddressProps) {
  const { t } = useTranslation()
  const address = `${window.location.origin}${accountPath(realm)}`

  return (
    <SettingsSection
      title={t('realms.accountPage.title')}
      description={t('realms.accountPage.description')}
    >
      <div className="flex min-w-0 items-center gap-1">
        <a
          href={address}
          target="_blank"
          rel="noreferrer"
          className="min-w-0 truncate rounded border border-border bg-subtle px-2 py-1 font-mono text-xs hover:underline"
        >
          {address}
        </a>
        <CopyButton value={address} label={t('realms.accountPage.copy')} />
      </div>
      <p className="mt-2 text-xs text-muted-foreground">{t('realms.accountPage.hint')}</p>
    </SettingsSection>
  )
}
