import { Alert } from '@leviutima/ds'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import {
  clientQueryKey,
  clientsQueryKey,
  revokeClientTokens,
} from '@/entities/client'
import type { Client } from '@/entities/client'
import { isConsoleClient } from '@/entities/session'
import { formatDateTime } from '@/shared/lib/date-time'
import { ConfirmAction } from '@/shared/ui'

interface RevokeClientTokensProps {
  realm: string
  client: Client
}

export function RevokeClientTokens({ realm, client }: RevokeClientTokensProps) {
  const { t, i18n } = useTranslation()
  const queryClient = useQueryClient()
  const signsMeOut = isConsoleClient(realm, client.clientId)
  const revoke = useMutation({
    mutationFn: () => revokeClientTokens(realm, client.clientId),
    onSuccess: (saved) => {
      queryClient.setQueryData(clientQueryKey(realm, client.clientId), saved)
      return queryClient.invalidateQueries({ queryKey: clientsQueryKey(realm) })
    },
  })

  return (
    <div className="flex flex-col items-start gap-3">
      <p className="text-sm text-muted-foreground">{t('clients.revoke.body')}</p>
      <p className="text-sm">
        <span className="text-muted-foreground">{t('clients.revoke.lastRevoked')} </span>
        {client.notBefore ? (
          <time dateTime={client.notBefore} title={client.notBefore}>
            {formatDateTime(client.notBefore, { locale: i18n.language })}
          </time>
        ) : (
          t('clients.revoke.never')
        )}
      </p>
      {signsMeOut && (
        <Alert tone="info" title={t('clients.revoke.consoleTitle')}>
          {t('clients.revoke.consoleBody')}
        </Alert>
      )}
      {revoke.isSuccess && (
        <p className="text-sm text-muted-foreground" role="status">
          {signsMeOut ? t('clients.revoke.doneSelf') : t('clients.revoke.doneOthers')}
        </p>
      )}
      <ConfirmAction
        key={client.notBefore ?? 'never'}
        label={t('clients.revoke.action')}
        question={
          signsMeOut ? t('clients.revoke.questionSelf') : t('clients.revoke.questionOthers')
        }
        failure={t('clients.revoke.failure')}
        status={revoke}
        onConfirm={() => revoke.mutate()}
      />
    </div>
  )
}
