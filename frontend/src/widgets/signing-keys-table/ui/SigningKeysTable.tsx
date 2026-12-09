import {
  Badge,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@leviutima/ds'
import { useTranslation } from 'react-i18next'
import { SessionExpiredError } from '@/entities/session'
import { useSigningKeysQuery } from '@/entities/signing-key'
import { RevokeSigningKeyButton } from '@/features/revoke-signing-key'
import { formatDateTime } from '@/shared/lib/date-time'
import { LoadFailed } from '@/shared/ui'

export function SigningKeysTable({ realm }: { realm: string }) {
  const { t, i18n } = useTranslation()
  const { data, error, isFetching, refetch } = useSigningKeysQuery(realm)
  const locale = i18n.language

  if ((isFetching && !data) || error instanceof SessionExpiredError) {
    return <p className="text-sm text-muted-foreground">{t('keys.table.loading')}</p>
  }
  if (!data) {
    return <LoadFailed message={t('keys.table.loadFailed')} onRetry={() => void refetch()} />
  }
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>{t('keys.table.kid')}</TableHead>
          <TableHead>{t('keys.table.status')}</TableHead>
          <TableHead>{t('keys.table.createdAt')}</TableHead>
          <TableHead>{t('keys.table.retireAt')}</TableHead>
          <TableHead>
            <span className="sr-only">{t('keys.table.actions')}</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {data.map((key) => (
          <TableRow key={key.kid}>
            <TableCell className="font-mono text-xs">{key.kid}</TableCell>
            <TableCell>
              <Badge variant={key.status === 'ACTIVE' ? 'solid' : 'outline'}>
                {key.status === 'ACTIVE' ? t('keys.table.active') : t('keys.table.passive')}
              </Badge>
            </TableCell>
            <TableCell className="whitespace-nowrap text-muted-foreground">
              {formatDateTime(key.createdAt, { locale })}
            </TableCell>
            <TableCell className="whitespace-nowrap text-muted-foreground">
              {key.retireAt ? formatDateTime(key.retireAt, { locale }) : t('keys.table.signing')}
            </TableCell>
            <TableCell className="text-right whitespace-nowrap">
              {key.status === 'PASSIVE' && <RevokeSigningKeyButton realm={realm} kid={key.kid} />}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
