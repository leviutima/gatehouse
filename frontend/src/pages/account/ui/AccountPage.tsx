import { useTranslation } from 'react-i18next'
import { useAccountQuery } from '@/entities/account'
import { SessionExpiredError } from '@/entities/session'
import { ChangeEmail } from '@/features/account/change-email'
import { ChangePasswordForm } from '@/features/account/change-password'
import { TwoStepVerification } from '@/features/account/two-step-verification'
import { LoadFailed, PageHeader, SettingsSection } from '@/shared/ui'
import { OwnSessions } from '@/widgets/user-sessions'

interface AccountPageProps {
  realm: string
}

export function AccountPage({ realm }: AccountPageProps) {
  const { t } = useTranslation()
  const { data, error, isFetching, refetch } = useAccountQuery(realm)

  if ((isFetching && !data) || error instanceof SessionExpiredError) {
    return <p className="text-sm text-muted-foreground">{t('account.loading')}</p>
  }
  if (!data) {
    return <LoadFailed message={t('account.loadFailed')} onRetry={() => void refetch()} />
  }
  return (
    <>
      <PageHeader
        title={data.username}
        description={
          data.username === data.email
            ? data.realmDisplayName
            : `${data.email} · ${data.realmDisplayName}`
        }
      />
      <div>
        <SettingsSection
          title={t('account.email.title')}
          description={t('account.email.description')}
        >
          <ChangeEmail realm={realm} account={data} />
        </SettingsSection>
        <SettingsSection
          title={t('account.password.title')}
          description={t('account.password.description')}
        >
          <ChangePasswordForm realm={realm} account={data} />
        </SettingsSection>
        <SettingsSection title={t('account.mfa.title')} description={t('account.mfa.description')}>
          <TwoStepVerification realm={realm} account={data} />
        </SettingsSection>
        <SettingsSection
          title={t('account.sessions.title')}
          description={t('account.sessions.description')}
        >
          <OwnSessions realm={realm} />
        </SettingsSection>
      </div>
    </>
  )
}
