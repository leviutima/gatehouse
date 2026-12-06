import {
  Alert,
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
import { Building2, SearchX } from 'lucide-react'
import { useState } from 'react'
import { useRealmsQuery } from '@/entities/realm'
import { SessionExpiredError } from '@/entities/session'
import { hasHttpStatus } from '@/shared/api'
import { countLabel, matchesQuery } from '@/shared/lib/text-filter'
import { EmptyState, ListToolbar, LoadFailed, SearchField } from '@/shared/ui'

export function RealmsTable() {
  const { data, error, isFetching, refetch } = useRealmsQuery()
  const [query, setQuery] = useState('')

  if ((isFetching && !data) || error instanceof SessionExpiredError) {
    return <p className="text-sm text-muted-foreground">Loading realms…</p>
  }
  if (hasHttpStatus(error, 403)) {
    return (
      <Alert tone="error">
        This account is not an administrator of the master realm, so it cannot
        list realms.
      </Alert>
    )
  }
  if (!data) {
    return <LoadFailed what="realms" onRetry={() => void refetch()} />
  }
  if (data.length === 0) {
    return (
      <EmptyState
        icon={Building2}
        title="No realms yet"
        description="Create a realm to start adding users, clients and roles."
        action={
          <Link to="/realms/new" className={buttonVariants({ size: 'sm' })}>
            New realm
          </Link>
        }
      />
    )
  }

  const realms = data.filter((realm) =>
    matchesQuery(query, [realm.name, realm.displayName]),
  )

  return (
    <>
      <ListToolbar
        search={
          <SearchField
            label="Filter realms"
            placeholder="Filter by name or display name"
            value={query}
            onChange={setQuery}
          />
        }
        summary={
          query.trim()
            ? `${realms.length} of ${countLabel(data.length, 'realm')}`
            : countLabel(data.length, 'realm')
        }
      />
      {realms.length === 0 ? (
        <EmptyState
          icon={SearchX}
          title="No realms match this filter"
          description="Check the spelling or clear the filter to see every realm."
        />
      ) : (
        <Table>
          <TableHeader className="bg-subtle">
            <TableRow>
              <TableHead className="w-1/3">Name</TableHead>
              <TableHead>Display name</TableHead>
              <TableHead className="w-32">Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {realms.map((realm) => (
              <TableRow key={realm.id}>
                <TableCell className="font-medium">
                  <Link
                    to="/realms/$realm/roles"
                    params={{ realm: realm.name }}
                    className="underline-offset-4 hover:underline"
                  >
                    {realm.name}
                  </Link>
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {realm.displayName || '—'}
                </TableCell>
                <TableCell>
                  <Badge variant={realm.enabled ? 'solid' : 'outline'}>
                    {realm.enabled ? 'Enabled' : 'Disabled'}
                  </Badge>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </>
  )
}
