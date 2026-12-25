import { useTranslation } from 'react-i18next'
import { SessionExpiredError } from '@/entities/session'
import { useUserSessionsQuery } from '@/entities/user-session'
import { EndAllUserSessionsButton, EndUserSessionButton } from '@/features/end-user-session'
import { LoadFailed } from '@/shared/ui'
import { SessionRow } from './SessionRow.tsx'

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
          <SessionRow
            key={session.id}
            session={session}
            currentLabel={t('users.sessions.current')}
            clientsLabel={
              session.clients.length > 0
                ? t('users.sessions.clients', { clients: session.clients.join(', ') })
                : t('users.sessions.noClients')
            }
          >
            <EndUserSessionButton
              realm={realm}
              userId={userId}
              sessionId={session.id}
              current={session.current}
            />
          </SessionRow>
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
