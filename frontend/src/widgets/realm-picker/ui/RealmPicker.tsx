import { Alert, Button, buttonVariants } from '@leviutima/ds'
import { Link } from '@tanstack/react-router'
import { Building2, SearchX } from 'lucide-react'
import { useState } from 'react'
import { useRealmsQuery } from '@/entities/realm'
import { SessionExpiredError } from '@/entities/session'
import { hasHttpStatus } from '@/shared/api'
import { countLabel, matchesQuery } from '@/shared/lib/text-filter'
import { EmptyState, ListToolbar, LoadFailed, SearchField } from '@/shared/ui'
import { CreateRealmCard } from './CreateRealmCard.tsx'
import { RealmCard } from './RealmCard.tsx'

const gridClass = 'grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3'

function LoadingGrid() {
  return (
    <div role="status" className={gridClass}>
      <span className="sr-only">Loading realms…</span>
      {[0, 1, 2].map((key) => (
        <div
          key={key}
          aria-hidden
          className="surface-raised flex min-h-40 animate-pulse flex-col rounded-xl border border-border p-4 motion-reduce:animate-none"
        >
          <span className="size-10 rounded-lg bg-subtle" />
          <span className="mt-4 h-3.5 w-24 rounded-sm bg-subtle" />
          <span className="mt-2 h-3.5 w-36 rounded-sm bg-subtle" />
          <span className="mt-auto h-3 w-full rounded-sm bg-subtle" />
        </div>
      ))}
    </div>
  )
}

export function RealmPicker() {
  const { data, error, isFetching, refetch } = useRealmsQuery()
  const [query, setQuery] = useState('')

  if ((isFetching && !data) || error instanceof SessionExpiredError) {
    return <LoadingGrid />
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
            Create realm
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
          action={
            <Button size="sm" variant="secondary" onClick={() => setQuery('')}>
              Clear filter
            </Button>
          }
        />
      ) : (
        <ul className={gridClass} aria-label="Realms">
          {realms.map((realm) => (
            <li key={realm.id} className="grid">
              <RealmCard realm={realm} />
            </li>
          ))}
          <li className="grid">
            <CreateRealmCard />
          </li>
        </ul>
      )}
    </>
  )
}
