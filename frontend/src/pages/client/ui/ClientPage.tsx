import { Alert, Badge } from '@leviutima/ds'
import { useNavigate } from '@tanstack/react-router'
import { Trans, useTranslation } from 'react-i18next'
import { useClientQuery } from '@/entities/client'
import { isAccountClient, isConsoleClient, SessionExpiredError } from '@/entities/session'
import { EditClientForm } from '@/features/client-settings'
import { CreateRoleForm } from '@/features/create-role'
import { DeleteClient } from '@/features/removal/delete-client'
import { RevokeClientTokens } from '@/features/revoke-client-tokens'
import { RotateClientSecret } from '@/features/rotate-client-secret'
import { hasHttpStatus } from '@/shared/api'
import { LoadFailed, PageHeader, SettingsSection } from '@/shared/ui'
import { RolesTable } from '@/widgets/roles-table'

interface ClientPageProps {
  realm: string
  clientId: string
}

export function ClientPage({ realm, clientId }: ClientPageProps) {
  const { t } = useTranslation()
  const { data, error, isFetching, refetch } = useClientQuery(realm, clientId)
  const navigate = useNavigate()

  if ((isFetching && !data) || error instanceof SessionExpiredError) {
    return <p className="text-sm text-muted-foreground">{t('clients.page.loading')}</p>
  }
  if (hasHttpStatus(error, 404)) {
    return <Alert tone="error">{t('clients.page.notFound', { clientId })}</Alert>
  }
  if (!data) {
    return <LoadFailed message={t('clients.page.loadFailed')} onRetry={() => void refetch()} />
  }
  return (
    <>
      <PageHeader
        title={
          <span className="flex items-center gap-3">
            <span className="font-mono">{data.clientId}</span>
            <Badge variant="outline">
              {t(`clients.types.${data.type}`)}
            </Badge>
            {!data.enabled && <Badge variant="outline">{t('common.disabled')}</Badge>}
          </span>
        }
        description={data.name}
      />
      <EditClientForm key={data.id} realm={realm} client={data} />
      {data.type === 'CONFIDENTIAL' && (
        <SettingsSection
          title={t('clients.page.secretTitle')}
          description={t('clients.page.secretDescription')}
          tip={t('tips.client.secret')}
        >
          <RotateClientSecret realm={realm} clientId={data.clientId} />
        </SettingsSection>
      )}
      <SettingsSection
        title={t('clients.page.tokensTitle')}
        description={t('clients.page.tokensDescription')}
        tip={t('tips.client.revoke')}
      >
        <RevokeClientTokens realm={realm} client={data} />
      </SettingsSection>
      <SettingsSection
        title={t('clients.page.rolesTitle')}
        tip={t('tips.client.roles')}
        description={
          <Trans
            i18nKey="clients.page.rolesDescription"
            values={{ clientId: data.clientId }}
            components={{ code: <code className="font-mono break-all" /> }}
          />
        }
      >
        <CreateRoleForm scope={{ realm, clientId: data.clientId }} />
        <RolesTable scope={{ realm, clientId: data.clientId }} />
      </SettingsSection>
      <SettingsSection
        title={t('clients.delete.title')}
        description={t('clients.delete.description')}
      >
        {isConsoleClient(realm, data.clientId) || isAccountClient(data.clientId) ? (
          <p className="text-sm text-muted-foreground">{t('clients.delete.protected')}</p>
        ) : (
          <DeleteClient
            realm={realm}
            clientId={data.clientId}
            onDeleted={() => void navigate({ to: '/realms/$realm/clients', params: { realm } })}
          />
        )}
      </SettingsSection>
    </>
  )
}
