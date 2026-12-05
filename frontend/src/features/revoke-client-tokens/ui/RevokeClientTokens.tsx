import { Alert } from '@leviutima/ds'
import { useMutation, useQueryClient } from '@tanstack/react-query'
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
      <p className="text-sm text-muted-foreground">
        Everyone signed in through this client has to sign in again, and
        services using client credentials have to request a new token. Tokens
        issued afterwards work normally.
      </p>
      <p className="text-sm">
        <span className="text-muted-foreground">Last revoked: </span>
        {client.notBefore ? (
          <time dateTime={client.notBefore} title={client.notBefore}>
            {formatDateTime(client.notBefore)}
          </time>
        ) : (
          'never'
        )}
      </p>
      {signsMeOut && (
        <Alert tone="info" title="The console signs in through this client">
          Revoking its tokens signs you out as well, along with every other
          administrator. The console then sends you to the login page.
        </Alert>
      )}
      {revoke.isSuccess && (
        <p className="text-sm text-muted-foreground" role="status">
          {signsMeOut
            ? 'Tokens revoked. Signing you out…'
            : 'Every token issued until now was revoked.'}
        </p>
      )}
      <ConfirmAction
        key={client.notBefore ?? 'never'}
        label="Revoke all tokens"
        question={
          signsMeOut
            ? 'Revoke all tokens and sign yourself out?'
            : 'Sign everyone out of this client?'
        }
        failure="Could not revoke the tokens."
        status={revoke}
        onConfirm={() => revoke.mutate()}
      />
    </div>
  )
}
