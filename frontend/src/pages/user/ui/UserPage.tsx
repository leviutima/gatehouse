import { Alert, Badge, buttonVariants } from '@leviutima/ds'
import { Link, useNavigate, useRouteContext } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { useRealmQuery } from '@/entities/realm'
import { SessionExpiredError } from '@/entities/session'
import { lockStatus, useUserQuery } from '@/entities/user'
import type { LockStatus, User } from '@/entities/user'
import { RemoveUser } from '@/features/removal/remove-user'
import { UserOtpStatus } from '@/features/reset-user-otp'
import { SetUserPasswordForm } from '@/features/set-user-password'
import { UserLockoutNotice } from '@/features/unlock-user'
import { UserRolesEditor } from '@/features/user-roles'
import { UserStatusSwitches } from '@/features/user-status'
import { hasHttpStatus } from '@/shared/api'
import { formatDateTime, formatShortInstant } from '@/shared/lib/date-time'
import { useNow } from '@/shared/lib/use-now'
import { CopyButton, LoadFailed, PageHeader, Panel } from '@/shared/ui'
import { UserClientRoles } from '@/widgets/user-client-roles'
import { UserSessions } from '@/widgets/user-sessions'

interface UserPageProps {
  realm: string
  userId: string
}

export function UserPage({ realm, userId }: UserPageProps) {
  const { t, i18n } = useTranslation()
  const { data, error, isFetching, refetch } = useUserQuery(realm, userId)
  const { data: realmData } = useRealmQuery(realm)
  const now = useNow(15_000)
  const navigate = useNavigate()
  const { user: signedIn } = useRouteContext({ from: '__root__' })

  if ((isFetching && !data) || error instanceof SessionExpiredError) {
    return <p className="text-sm text-muted-foreground">{t('users.page.loading')}</p>
  }
  if (hasHttpStatus(error, 404) || hasHttpStatus(error, 400)) {
    return <Alert tone="error">{t('users.page.notFound')}</Alert>
  }
  if (!data) {
    return <LoadFailed message={t('users.page.loadFailed')} onRetry={() => void refetch()} />
  }
  const lock: LockStatus =
    realmData?.bruteForceProtected === false
      ? { locked: false, failures: data.loginFailures }
      : lockStatus(data, now)
  const anonymized = data.anonymizedAt !== null
  const isSelf = realm === 'master' && data.username === signedIn.username

  return (
    <>
      <PageHeader
        title={
          <span className="flex min-w-0 items-center gap-3">
            <span className="truncate">{data.username}</span>
            {!data.enabled && <Badge variant="outline">{t('common.disabled')}</Badge>}
            {lock.locked && <Badge variant="outline">{t('common.locked')}</Badge>}
            {anonymized && <Badge variant="outline">{t('users.anonymized')}</Badge>}
          </span>
        }
        description={data.name ? `${data.name} · ${data.email}` : data.email}
        actions={
          <Link
            to="/realms/$realm/audit"
            params={{ realm }}
            search={{ userId: data.id }}
            className={buttonVariants({ variant: 'secondary', size: 'sm' })}
          >
            {t('users.page.activity')}
          </Link>
        }
      />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="flex min-w-0 flex-col gap-6">
          {anonymized ? (
            <Alert tone="info" title={t('users.remove.anonymizedTitle')}>
              {t('users.remove.anonymizedBody', {
                time: formatDateTime(data.anonymizedAt ?? '', { locale: i18n.language }),
              })}
            </Alert>
          ) : (
          <>
          <Panel
            tourId="user-status"
            title={t('users.page.statusTitle')}
            description={t('users.page.statusDescription')}
          >
            <div className="flex flex-col gap-4">
              {lock.locked && (
                <UserLockoutNotice
                  realm={realm}
                  userId={data.id}
                  until={lock.until}
                  remainingMinutes={lock.remainingMinutes}
                  failures={lock.failures}
                />
              )}
              <UserStatusSwitches realm={realm} user={data} />
              {!lock.locked && lock.failures > 0 && (
                <p className="text-sm text-muted-foreground">
                  {t('users.page.failuresInRow', { count: lock.failures })}
                </p>
              )}
            </div>
          </Panel>
          <Panel title={t('users.page.mfaTitle')} description={t('users.page.mfaDescription')}>
            <UserOtpStatus
              realm={realm}
              userId={data.id}
              configured={data.otpConfigured}
              required={realmData?.otpRequired === true}
            />
          </Panel>
          <Panel
            title={t('users.page.sessionsTitle')}
            description={t('users.page.sessionsDescription')}
          >
            <UserSessions realm={realm} userId={data.id} />
          </Panel>
          <Panel
            tourId="user-password"
            title={t('users.page.passwordTitle')}
            description={t('users.page.passwordDescription')}
          >
            <SetUserPasswordForm realm={realm} userId={data.id} />
          </Panel>
          <Panel
            tourId="user-roles"
            title={t('users.page.realmRolesTitle')}
            description={t('users.page.realmRolesDescription')}
            tip={t('tips.user.realmRoles')}
          >
            <UserRolesEditor scope={{ realm }} userId={data.id} />
          </Panel>
          <Panel
            title={t('users.page.clientRolesTitle')}
            description={t('users.page.clientRolesDescription')}
            tip={t('tips.user.clientRoles')}
          >
            <UserClientRoles realm={realm} userId={data.id} />
          </Panel>
          </>
          )}
          <Panel title={t('users.remove.title')} description={t('users.remove.description')}>
            {isSelf ? (
              <p className="text-sm text-muted-foreground">{t('users.remove.self')}</p>
            ) : (
              <RemoveUser
                realm={realm}
                user={data}
                onDeleted={() => void navigate({ to: '/realms/$realm/users', params: { realm } })}
              />
            )}
          </Panel>
        </div>
        <UserAbout user={data} lock={lock} />
      </div>
    </>
  )
}

function UserAbout({ user, lock }: { user: User; lock: LockStatus }) {
  const { t, i18n } = useTranslation()
  const locale = i18n.language
  return (
    <Panel title={t('users.about.title')}>
      <dl className="flex flex-col gap-4 text-sm">
        <AboutItem label={t('users.about.userId')}>
          <span className="flex min-w-0 items-center gap-1">
            <code title={user.id} className="min-w-0 truncate font-mono text-xs">
              {user.id}
            </code>
            <CopyButton value={user.id} label={t('users.about.copyUserId')} />
          </span>
        </AboutItem>
        <AboutItem label={t('users.about.username')}>{user.username}</AboutItem>
        <AboutItem label={t('users.about.email')}>
          <span className="block truncate" title={user.email}>
            {user.email}
          </span>
          <span className="text-muted-foreground">
            {user.emailVerified ? t('users.about.verified') : t('users.about.notVerified')}
          </span>
        </AboutItem>
        <AboutItem label={t('users.about.signIn')}>
          <span className="flex flex-wrap items-center gap-2">
            <Badge variant={user.enabled ? 'solid' : 'outline'}>
              {user.enabled ? t('common.enabled') : t('common.disabled')}
            </Badge>
            {lock.locked && <Badge variant="outline">{t('common.locked')}</Badge>}
            {user.otpConfigured && <Badge variant="outline">{t('users.about.mfa')}</Badge>}
          </span>
          {lock.locked ? (
            <span className="mt-1 block text-muted-foreground">
              <Trans
                i18nKey="users.about.until"
                values={{ time: formatShortInstant(lock.until, { locale }) }}
                components={{
                  time: (
                    <time dateTime={lock.until} title={formatDateTime(lock.until, { locale })} />
                  ),
                }}
              />
            </span>
          ) : (
            lock.failures > 0 && (
              <span className="mt-1 block text-muted-foreground">
                {t('users.about.failedAttempts', { count: lock.failures })}
              </span>
            )
          )}
        </AboutItem>
      </dl>
    </Panel>
  )
}

function AboutItem({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="mb-1 text-xs font-medium text-muted-foreground">{label}</dt>
      <dd className="min-w-0">{children}</dd>
    </div>
  )
}
