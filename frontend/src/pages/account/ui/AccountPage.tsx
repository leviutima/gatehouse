import { useTranslation } from 'react-i18next'
import { useAccountQuery } from '@/entities/account'
import { SessionExpiredError } from '@/entities/session'
import { ChangeEmail } from '@/features/account/change-email'
import { ChangePasswordForm } from '@/features/account/change-password'
import { EditProfileForm } from '@/features/account/edit-profile'
import { TwoStepVerification } from '@/features/account/two-step-verification'
import { LoadFailed, Panel } from '@/shared/ui'
import { AccountHeader, AccountSecurity } from '@/widgets/account-overview'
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
      <AccountHeader account={data} />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="min-w-0 lg:sticky lg:top-20 lg:order-last">
          <AccountSecurity account={data} />
        </div>
        <div className="flex min-w-0 flex-col gap-6">
          <Panel title={t('account.profile.title')} description={t('account.profile.description')}>
            <EditProfileForm realm={realm} account={data} />
          </Panel>
          <Panel
            id="email"
            title={t('account.email.title')}
            description={t('account.email.description')}
          >
            <ChangeEmail realm={realm} account={data} />
          </Panel>
          <Panel
            id="password"
            title={t('account.password.title')}
            description={t('account.password.description')}
          >
            <ChangePasswordForm realm={realm} account={data} />
          </Panel>
          <Panel id="mfa" title={t('account.mfa.title')} description={t('account.mfa.description')}>
            <TwoStepVerification realm={realm} account={data} />
          </Panel>
          <Panel
            id="sessions"
            title={t('account.sessions.title')}
            description={t('account.sessions.description')}
          >
            <OwnSessions realm={realm} />
          </Panel>
        </div>
      </div>
    </>
  )
}
