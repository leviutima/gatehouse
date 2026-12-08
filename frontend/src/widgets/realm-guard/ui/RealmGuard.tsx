import { Alert, Badge } from '@leviutima/ds'
import type { ReactNode } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { useRealmQuery } from '@/entities/realm'
import { SessionExpiredError } from '@/entities/session'
import { hasHttpStatus } from '@/shared/api'
import { LoadFailed } from '@/shared/ui'

interface RealmGuardProps {
  realm: string
  children: ReactNode
}

export function RealmGuard({ realm, children }: RealmGuardProps) {
  const { t } = useTranslation()
  const { data, error, isFetching, refetch } = useRealmQuery(realm)

  if ((isFetching && !data) || error instanceof SessionExpiredError) {
    return <p className="text-sm text-muted-foreground">{t('realms.guard.loading')}</p>
  }
  if (hasHttpStatus(error, 404)) {
    return <Alert tone="error">{t('realms.guard.notFound', { realm })}</Alert>
  }
  if (!data) {
    return <LoadFailed message={t('realms.guard.loadFailed')} onRetry={() => void refetch()} />
  }
  return (
    <>
      {!data.enabled && (
        <Alert className="mb-6" title={t('realms.guard.disabledTitle')}>
          <Trans
            i18nKey="realms.guard.disabledBody"
            components={{ badge: <Badge variant="outline" /> }}
          />
        </Alert>
      )}
      {children}
    </>
  )
}
