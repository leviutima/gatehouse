import { Select } from '@leviutima/ds'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useClientsQuery } from '@/entities/client'
import { UserRolesEditor } from '@/features/user-roles'

interface UserClientRolesProps {
  realm: string
  userId: string
}

export function UserClientRoles({ realm, userId }: UserClientRolesProps) {
  const { t } = useTranslation()
  const clients = useClientsQuery(realm)
  const [clientId, setClientId] = useState('')

  if (!clients.data) {
    return (
      <p className="text-sm text-muted-foreground">
        {clients.isError ? t('users.clientRoles.loadFailed') : t('users.clientRoles.loading')}
      </p>
    )
  }
  if (clients.data.length === 0) {
    return <p className="text-sm text-muted-foreground">{t('users.clientRoles.none')}</p>
  }
  return (
    <div className="flex flex-col gap-4">
      <div className="max-w-60">
        <Select
          aria-label={t('users.clientRoles.client')}
          value={clientId}
          onChange={(event) => setClientId(event.target.value)}
        >
          <option value="">{t('users.clientRoles.choose')}</option>
          {clients.data.map((client) => (
            <option key={client.id} value={client.clientId}>
              {client.clientId}
            </option>
          ))}
        </Select>
      </div>
      {clientId && (
        <UserRolesEditor key={clientId} scope={{ realm, clientId }} userId={userId} />
      )}
    </div>
  )
}
