import { Badge } from '@leviutima/ds'
import { Monitor, Smartphone } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { SessionExpiredError } from '@/entities/session'
import { deviceOf, useUserSessionsQuery } from '@/entities/user-session'
import type { UserSession } from '@/entities/user-session'
import { EndAllUserSessionsButton, EndUserSessionButton } from '@/features/end-user-session'
import { formatDateTime, formatShortInstant } from '@/shared/lib/date-time'
import { LoadFailed } from '@/shared/ui'
import { deviceLabel } from '../model/device-label.ts'

interface UserSessionsProps {
  realm: string
  userId: string
}

export function UserSessions({ realm, userId }: UserSessionsProps) {
  const { t } = useTranslation()
  const { data, error, isFetching, refetch } = useUserSessionsQuery(realm, userId)

  if ((isFetching && !data) || error instanceof SessionExpiredError) {
    return <p className="text-sm text-muted-foreground">{t('users.sessions.loading')}</p>
  }
  if (!data) {
    return (
      <LoadFailed message={t('users.sessions.loadFailed')} onRetry={() => void refetch()} />
    )
  }
  if (data.length === 0) {
    return <p className="text-sm text-muted-foreground">{t('users.sessions.empty')}</p>
  }
  return (
    <div className="flex flex-col gap-3">
      <ul className="flex flex-col divide-y divide-border">
        {data.map((session) => (
          <SessionRow key={session.id} realm={realm} userId={userId} session={session} />
        ))}
      </ul>
      <div className="flex justify-end">
        <EndAllUserSessionsButton
          realm={realm}
          userId={userId}
          includesCurrent={data.some((session) => session.current)}
        />
      </div>
    </div>
  )
}

interface SessionRowProps {
  realm: string
  userId: string
  session: UserSession
}

function SessionRow({ realm, userId, session }: SessionRowProps) {
  const { t, i18n } = useTranslation()
  const locale = i18n.language
  const device = deviceOf(session.userAgent)
  const Icon = device.mobile ? Smartphone : Monitor
  const details = [
    session.ipAddress ?? t('users.sessions.unknownIp'),
    t('users.sessions.lastSeen', { time: formatShortInstant(session.lastSeenAt, { locale }) }),
    t('users.sessions.started', { time: formatDateTime(session.startedAt, { locale }) }),
  ]

  return (
    <li className="flex flex-wrap items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
      <div className="flex min-w-0 items-start gap-2.5">
        <Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
        <div className="min-w-0 text-sm">
          <p className="flex flex-wrap items-center gap-2 font-medium text-foreground">
            <span title={session.userAgent ?? undefined}>{deviceLabel(device, t)}</span>
            {session.current && <Badge variant="solid">{t('users.sessions.current')}</Badge>}
            {session.amr.includes('otp') && (
              <Badge variant="outline">{t('users.sessions.mfa')}</Badge>
            )}
          </p>
          <p className="text-muted-foreground">{details.join(' · ')}</p>
          <p className="text-muted-foreground">
            {session.clients.length > 0
              ? t('users.sessions.clients', { clients: session.clients.join(', ') })
              : t('users.sessions.noClients')}
          </p>
        </div>
      </div>
      <EndUserSessionButton
        realm={realm}
        userId={userId}
        sessionId={session.id}
        current={session.current}
      />
    </li>
  )
}
