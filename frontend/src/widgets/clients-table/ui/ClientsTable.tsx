import {
  Badge,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@leviutima/ds'
import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { useClientsQuery } from '@/entities/client'
import { SessionExpiredError } from '@/entities/session'
import { LoadFailed } from '@/shared/ui'

interface ClientsTableProps {
  realm: string
}

export function ClientsTable({ realm }: ClientsTableProps) {
  const { t } = useTranslation()
  const { data, error, isFetching, refetch } = useClientsQuery(realm)

  if ((isFetching && !data) || error instanceof SessionExpiredError) {
    return <p className="text-sm text-muted-foreground">{t('clients.list.loading')}</p>
  }
  if (!data) {
    return <LoadFailed message={t('clients.list.loadFailed')} onRetry={() => void refetch()} />
  }
  if (data.length === 0) {
    return <p className="text-sm text-muted-foreground">{t('clients.list.empty')}</p>
  }
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="w-1/3">{t('clients.list.clientId')}</TableHead>
          <TableHead>{t('clients.list.name')}</TableHead>
          <TableHead>{t('clients.list.type')}</TableHead>
          <TableHead>{t('clients.list.status')}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {data.map((client) => (
          <TableRow key={client.id}>
            <TableCell className="font-mono">
              <Link
                to="/realms/$realm/clients/$clientId"
                params={{ realm, clientId: client.clientId }}
                className="underline-offset-4 hover:underline"
              >
                {client.clientId}
              </Link>
            </TableCell>
            <TableCell>{client.name}</TableCell>
            <TableCell className="text-muted-foreground">
              {t(`clients.types.${client.type}`)}
            </TableCell>
            <TableCell>
              <Badge variant={client.enabled ? 'solid' : 'outline'}>
                {client.enabled ? t('common.enabled') : t('common.disabled')}
              </Badge>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
