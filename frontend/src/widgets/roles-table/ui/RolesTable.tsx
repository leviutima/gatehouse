import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@leviutima/ds'
import { useTranslation } from 'react-i18next'
import { useRolesQuery } from '@/entities/role'
import type { RoleScope } from '@/entities/role'
import { SessionExpiredError } from '@/entities/session'
import { DeleteRoleButton } from '@/features/delete-role'
import { LoadFailed } from '@/shared/ui'

interface RolesTableProps {
  scope: RoleScope
}

export function RolesTable({ scope }: RolesTableProps) {
  const { t } = useTranslation()
  const { data, error, isFetching, refetch } = useRolesQuery(scope)
  const isRealmScope = scope.clientId === undefined

  if ((isFetching && !data) || error instanceof SessionExpiredError) {
    return <p className="text-sm text-muted-foreground">{t('roles.table.loading')}</p>
  }
  if (!data) {
    return <LoadFailed message={t('roles.table.loadFailed')} onRetry={() => void refetch()} />
  }
  if (data.length === 0) {
    return <p className="text-sm text-muted-foreground">{t('roles.table.empty')}</p>
  }
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="w-1/3">{t('roles.table.name')}</TableHead>
          <TableHead>{t('roles.table.description')}</TableHead>
          <TableHead>
            <span className="sr-only">{t('roles.table.actions')}</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {data.map((role) => (
          <TableRow key={role.id}>
            <TableCell className="font-mono">{role.name}</TableCell>
            <TableCell className="text-muted-foreground">
              {role.description ?? t('common.empty')}
            </TableCell>
            <TableCell className="text-right whitespace-nowrap">
              {!(isRealmScope && role.name === 'admin') && (
                <DeleteRoleButton scope={scope} roleName={role.name} />
              )}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
