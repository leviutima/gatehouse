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
import { Link, useNavigate } from '@tanstack/react-router'
import { SearchX, Users } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useRealmQuery } from '@/entities/realm'
import { SessionExpiredError } from '@/entities/session'
import { isLocked, useUsersQuery } from '@/entities/user'
import { useNow } from '@/shared/lib/use-now'
import { EmptyState, ListToolbar, LoadFailed, Pager, SearchField } from '@/shared/ui'

const PAGE_SIZE = 50
const SEARCH_DELAY_MS = 300

interface UsersTableProps {
  realm: string
  page: number
  search: string
}

export function UsersTable({ realm, page, search }: UsersTableProps) {
  const { t } = useTranslation()
  const navigate = useNavigate({ from: '/realms/$realm/users/' })
  const [typed, setTyped] = useState(search)
  const { data, error, isFetching, refetch } = useUsersQuery(realm, {
    offset: (page - 1) * PAGE_SIZE,
    limit: PAGE_SIZE,
    search: search || undefined,
  })
  const { data: realmData } = useRealmQuery(realm)
  const now = useNow(30_000)
  const lockEnforced = realmData?.bruteForceProtected !== false

  useEffect(() => {
    const next = typed.trim()
    if (next === search) {
      return
    }
    const timer = window.setTimeout(() => {
      void navigate({ search: { search: next || undefined }, replace: true })
    }, SEARCH_DELAY_MS)
    return () => window.clearTimeout(timer)
  }, [typed, search, navigate])

  if ((isFetching && !data) || error instanceof SessionExpiredError) {
    return <p className="text-sm text-muted-foreground">{t('users.list.loading')}</p>
  }
  if (!data) {
    return <LoadFailed message={t('users.list.loadFailed')} onRetry={() => void refetch()} />
  }
  if (data.total === 0 && !search) {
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

  const pageLink = (target: number) => ({
    to: '/realms/$realm/users' as const,
    params: { realm },
    search: { page: target > 1 ? target : undefined, search: search || undefined },
  })
  const summary = search
    ? t('users.list.found', { count: data.total })
    : t('users.list.count', { count: data.total })

  return (
    <div className="flex flex-col gap-4">
      <div>
        <ListToolbar
          search={
            <SearchField
              label={t('users.list.searchLabel')}
              placeholder={t('users.list.searchPlaceholder')}
              value={typed}
              onChange={setTyped}
            />
          }
          summary={summary}
        />
        {data.users.length === 0 ? (
          search ? (
            <EmptyState
              icon={SearchX}
              title={t('users.list.noMatchTitle')}
              description={t('users.list.noMatchBody', { search })}
              action={
                <Button size="sm" variant="secondary" onClick={() => setTyped('')}>
                  {t('users.list.clearSearch')}
                </Button>
              }
            />
          ) : (
            <EmptyState
              icon={Users}
              title={t('users.list.emptyPageTitle', { page })}
              description={t('users.list.emptyPageBody')}
              action={
                <Link
                  {...pageLink(1)}
                  className={buttonVariants({ variant: 'secondary', size: 'sm' })}
                >
                  {t('users.list.firstPage')}
                </Link>
              }
            />
          )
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
              {data.users.map((user) => (
                <TableRow key={user.id}>
                  <TableCell className="font-medium">
                    <Link
                      to="/realms/$realm/users/$userId"
                      params={{ realm, userId: user.id }}
                      className="underline-offset-4 hover:underline"
                    >
                      {user.username}
                    </Link>
                    {user.name && (
                      <span className="block truncate text-xs font-normal text-muted-foreground">
                        {user.name}
                      </span>
                    )}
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
      <Pager
        page={page}
        total={data.total}
        pageSize={PAGE_SIZE}
        renderLink={(target, className, label) => (
          <Link {...pageLink(target)} className={className}>
            {label}
          </Link>
        )}
      />
    </div>
  )
}
