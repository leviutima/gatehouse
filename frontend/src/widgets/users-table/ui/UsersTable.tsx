import {
  Badge,
  Button,
  buttonVariants,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@leviutima/ds'
import { Link } from '@tanstack/react-router'
import { SearchX, Users } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { SessionExpiredError } from '@/entities/session'
import { useRealmQuery } from '@/entities/realm'
import { isLocked, useUsersQuery } from '@/entities/user'
import { matchesQuery } from '@/shared/lib/text-filter'
import { useNow } from '@/shared/lib/use-now'
import { EmptyState, ListToolbar, LoadFailed, SearchField } from '@/shared/ui'

const PAGE_SIZE = 50

interface UsersTableProps {
  realm: string
  page: number
}

export function UsersTable({ realm, page }: UsersTableProps) {
  const { t } = useTranslation()
  const { data, error, isFetching, refetch } = useUsersQuery(realm, {
    offset: (page - 1) * PAGE_SIZE,
    limit: PAGE_SIZE + 1,
  })
  const [query, setQuery] = useState('')
  const { data: realmData } = useRealmQuery(realm)
  const now = useNow(30_000)
  const lockEnforced = realmData?.bruteForceProtected !== false

  if ((isFetching && !data) || error instanceof SessionExpiredError) {
    return <p className="text-sm text-muted-foreground">{t('users.list.loading')}</p>
  }
  if (!data) {
    return <LoadFailed message={t('users.list.loadFailed')} onRetry={() => void refetch()} />
  }
  if (data.length === 0 && page === 1) {
    return (
      <EmptyState
        icon={Users}
        title={t('users.list.emptyTitle')}
        description={t('users.list.emptyBody')}
        action={
          <Link
            to="/realms/$realm/users/new"
            params={{ realm }}
            className={buttonVariants({ size: 'sm' })}
          >
            {t('users.list.create')}
          </Link>
        }
      />
    )
  }

  if (data.length === 0) {
    return (
      <EmptyState
        icon={Users}
        title={t('users.list.emptyPageTitle', { page })}
        description={t('users.list.emptyPageBody')}
        action={
          <Link
            to="/realms/$realm/users"
            params={{ realm }}
            className={buttonVariants({ variant: 'secondary', size: 'sm' })}
          >
            {t('users.list.firstPage')}
          </Link>
        }
      />
    )
  }

  const pageUsers = data.slice(0, PAGE_SIZE)
  const hasNext = data.length > PAGE_SIZE
  const paginated = page > 1 || hasNext
  const users = pageUsers.filter((user) =>
    matchesQuery(query, [user.username, user.email]),
  )
  const total = paginated
    ? t('users.list.countOnPage', { count: pageUsers.length, page })
    : t('users.list.count', { count: pageUsers.length })

  return (
    <div className="flex flex-col gap-4">
      <div>
        <ListToolbar
          search={
            <SearchField
              label={paginated ? t('users.list.filterLabelPage') : t('users.list.filterLabel')}
              placeholder={
                paginated
                  ? t('users.list.filterPlaceholderPage')
                  : t('users.list.filterPlaceholder')
              }
              value={query}
              onChange={setQuery}
            />
          }
          summary={query.trim() ? t('common.filtered', { shown: users.length, total }) : total}
        />
        {users.length === 0 ? (
          <EmptyState
            icon={SearchX}
            title={t('users.list.noMatchTitle')}
            description={
              paginated ? t('users.list.noMatchBodyPage') : t('users.list.noMatchBody')
            }
            action={
              <Button size="sm" variant="secondary" onClick={() => setQuery('')}>
                {t('common.clearFilter')}
              </Button>
            }
          />
        ) : (
          <Table>
            <TableHeader className="bg-subtle">
              <TableRow>
                <TableHead className="w-1/3">{t('users.list.username')}</TableHead>
                <TableHead>{t('users.list.email')}</TableHead>
                <TableHead className="w-44">{t('users.list.status')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.map((user) => (
                <TableRow key={user.id}>
                  <TableCell className="font-medium">
                    <Link
                      to="/realms/$realm/users/$userId"
                      params={{ realm, userId: user.id }}
                      className="underline-offset-4 hover:underline"
                    >
                      {user.username}
                    </Link>
                  </TableCell>
                  <TableCell>
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="truncate">{user.email}</span>
                      {!user.emailVerified && <Badge variant="outline">{t('users.list.unverified')}</Badge>}
                    </span>
                  </TableCell>
                  <TableCell>
                    <span className="flex items-center gap-2">
                      <Badge variant={user.enabled ? 'solid' : 'outline'}>
                        {user.enabled ? t('common.enabled') : t('common.disabled')}
                      </Badge>
                      {user.anonymizedAt && (
                        <Badge variant="outline">{t('users.anonymized')}</Badge>
                      )}
                      {lockEnforced && isLocked(user, now) && (
                        <Badge variant="outline">{t('common.locked')}</Badge>
                      )}
                    </span>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>
      {paginated && (
        <nav className="flex items-center justify-center gap-3 text-sm" aria-label={t('users.list.pages')}>
          {page > 1 && (
            <Link
              to="/realms/$realm/users"
              params={{ realm }}
              search={{ page: page - 1 }}
              className={buttonVariants({ variant: 'secondary', size: 'sm' })}
            >
              {t('users.list.previous')}
            </Link>
          )}
          <span className="text-muted-foreground tabular-nums">{t('users.list.page', { page })}</span>
          {hasNext && (
            <Link
              to="/realms/$realm/users"
              params={{ realm }}
              search={{ page: page + 1 }}
              className={buttonVariants({ variant: 'secondary', size: 'sm' })}
            >
              {t('users.list.next')}
            </Link>
          )}
        </nav>
      )}
    </div>
  )
}
