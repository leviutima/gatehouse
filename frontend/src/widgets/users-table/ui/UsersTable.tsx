import {
  Badge,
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
import { SessionExpiredError } from '@/entities/session'
import { useRealmQuery } from '@/entities/realm'
import { isLocked, useUsersQuery } from '@/entities/user'
import { countLabel, matchesQuery } from '@/shared/lib/text-filter'
import { useNow } from '@/shared/lib/use-now'
import { EmptyState, ListToolbar, LoadFailed, SearchField } from '@/shared/ui'

const PAGE_SIZE = 50

interface UsersTableProps {
  realm: string
  page: number
}

export function UsersTable({ realm, page }: UsersTableProps) {
  const { data, error, isFetching, refetch } = useUsersQuery(realm, {
    offset: (page - 1) * PAGE_SIZE,
    limit: PAGE_SIZE + 1,
  })
  const [query, setQuery] = useState('')
  const { data: realmData } = useRealmQuery(realm)
  const now = useNow(30_000)
  const lockEnforced = realmData?.bruteForceProtected !== false

  if ((isFetching && !data) || error instanceof SessionExpiredError) {
    return <p className="text-sm text-muted-foreground">Loading users…</p>
  }
  if (!data) {
    return <LoadFailed what="users" onRetry={() => void refetch()} />
  }
  if (data.length === 0 && page === 1) {
    return (
      <EmptyState
        icon={Users}
        title="No users yet"
        description="Users created here can sign in to every client of this realm."
        action={
          <Link
            to="/realms/$realm/users/new"
            params={{ realm }}
            className={buttonVariants({ size: 'sm' })}
          >
            New user
          </Link>
        }
      />
    )
  }

  if (data.length === 0) {
    return (
      <EmptyState
        icon={Users}
        title={`Page ${page} has no users`}
        description="The list is shorter than this page number."
        action={
          <Link
            to="/realms/$realm/users"
            params={{ realm }}
            className={buttonVariants({ variant: 'secondary', size: 'sm' })}
          >
            Go to the first page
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
  const loaded = countLabel(pageUsers.length, 'user')
  const total = paginated ? `${loaded} on page ${page}` : loaded

  return (
    <div className="flex flex-col gap-4">
      <div>
        <ListToolbar
          search={
            <SearchField
              label={paginated ? 'Filter users on this page' : 'Filter users'}
              placeholder={
                paginated
                  ? 'Filter this page by username or email'
                  : 'Filter by username or email'
              }
              value={query}
              onChange={setQuery}
            />
          }
          summary={query.trim() ? `${users.length} of ${total}` : total}
        />
        {users.length === 0 ? (
          <EmptyState
            icon={SearchX}
            title="No users match this filter"
            description={
              paginated
                ? 'The filter only searches the users loaded on this page. Try another page or clear the filter.'
                : 'Check the spelling or clear the filter to see every user.'
            }
          />
        ) : (
          <Table>
            <TableHeader className="bg-subtle">
              <TableRow>
                <TableHead className="w-1/3">Username</TableHead>
                <TableHead>Email</TableHead>
                <TableHead className="w-44">Status</TableHead>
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
                      {!user.emailVerified && <Badge variant="outline">Unverified</Badge>}
                    </span>
                  </TableCell>
                  <TableCell>
                    <span className="flex items-center gap-2">
                      <Badge variant={user.enabled ? 'solid' : 'outline'}>
                        {user.enabled ? 'Enabled' : 'Disabled'}
                      </Badge>
                      {lockEnforced && isLocked(user, now) && (
                        <Badge variant="outline">Locked</Badge>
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
        <nav className="flex items-center justify-center gap-3 text-sm" aria-label="Pages">
          {page > 1 && (
            <Link
              to="/realms/$realm/users"
              params={{ realm }}
              search={{ page: page - 1 }}
              className={buttonVariants({ variant: 'secondary', size: 'sm' })}
            >
              Previous
            </Link>
          )}
          <span className="text-muted-foreground tabular-nums">Page {page}</span>
          {hasNext && (
            <Link
              to="/realms/$realm/users"
              params={{ realm }}
              search={{ page: page + 1 }}
              className={buttonVariants({ variant: 'secondary', size: 'sm' })}
            >
              Next
            </Link>
          )}
        </nav>
      )}
    </div>
  )
}
