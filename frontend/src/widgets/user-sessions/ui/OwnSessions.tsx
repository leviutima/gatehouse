import { useTranslation } from 'react-i18next'
import { SessionExpiredError } from '@/entities/session'
import { useOwnSessionsQuery } from '@/entities/user-session'
import { EndOtherSessionsButton, EndOwnSessionButton } from '@/features/account/end-own-session'
import { LoadFailed } from '@/shared/ui'
import { SessionRow } from './SessionRow.tsx'

interface OwnSessionsProps {
  realm: string
}

export function OwnSessions({ realm }: OwnSessionsProps) {
  const { t } = useTranslation()
  const { data, error, isFetching, refetch } = useOwnSessionsQuery(realm)

  if ((isFetching && !data) || error instanceof SessionExpiredError) {
    return <p className="text-sm text-muted-foreground">{t('users.sessions.loading')}</p>
  }
  if (!data) {
    return (
      <LoadFailed message={t('users.sessions.loadFailed')} onRetry={() => void refetch()} />
    )
  }
  return (
    <div className="flex flex-col gap-3">
      <ul className="flex flex-col divide-y divide-border">
        {data.map((session) => (
          <SessionRow
            key={session.id}
            session={session}
            currentLabel={t('account.sessions.current')}
            clientsLabel={
              session.clients.length > 0
                ? t('account.sessions.apps', { clients: session.clients.join(', ') })
                : t('account.sessions.noApps')
            }
          >
            {!session.current && <EndOwnSessionButton realm={realm} sessionId={session.id} />}
          </SessionRow>
        ))}
      </ul>
      {data.some((session) => !session.current) && (
        <div className="flex justify-end">
          <EndOtherSessionsButton realm={realm} />
        </div>
      )}
    </div>
  )
}
