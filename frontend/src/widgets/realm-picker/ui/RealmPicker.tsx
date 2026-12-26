import { Alert, Button, buttonVariants } from '@leviutima/ds'
import { Link } from '@tanstack/react-router'
import { Building2, SearchX } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useRealmsQuery } from '@/entities/realm'
import { SessionExpiredError } from '@/entities/session'
import { hasHttpStatus } from '@/shared/api'
import { matchesQuery } from '@/shared/lib/text-filter'
import { EmptyState, ListToolbar, LoadFailed, SearchField } from '@/shared/ui'
import { CreateRealmCard } from './CreateRealmCard.tsx'
import { RealmCard } from './RealmCard.tsx'

const gridClass = 'grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3'

function LoadingGrid() {
  const { t } = useTranslation()
  return (
    <div role="status" className={gridClass}>
      <span className="sr-only">{t('realms.picker.loading')}</span>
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
  const { t } = useTranslation()
  const { data, error, isFetching, refetch } = useRealmsQuery()
  const [query, setQuery] = useState('')

  if ((isFetching && !data) || error instanceof SessionExpiredError) {
    return <LoadingGrid />
  }
  if (hasHttpStatus(error, 403)) {
    return (
      <Alert tone="error">
        {t('realms.picker.forbidden')}
      </Alert>
    )
  }
  if (!data) {
    return <LoadFailed message={t('realms.picker.loadFailed')} onRetry={() => void refetch()} />
  }
  if (data.length === 0) {
    return (
      <EmptyState
        icon={Building2}
        title={t('realms.picker.emptyTitle')}
        description={t('realms.picker.emptyBody')}
        action={
          <Link to="/realms/new" className={buttonVariants({ size: 'sm' })}>
            {t('realms.picker.create')}
          </Link>
        }
      />
    )
  }

  const total = t('realms.picker.count', { count: data.length })
  const realms = data.filter((realm) =>
    matchesQuery(query, [realm.name, realm.displayName]),
  )

  return (
    <>
      <ListToolbar
        search={
          <SearchField
            label={t('realms.picker.filterLabel')}
            placeholder={t('realms.picker.filterPlaceholder')}
            value={query}
            onChange={setQuery}
          />
        }
        summary={
          query.trim()
            ? t('common.filtered', { shown: realms.length, total })
            : total
        }
      />
      {realms.length === 0 ? (
        <EmptyState
          icon={SearchX}
          title={t('realms.picker.noMatchTitle')}
          description={t('realms.picker.noMatchBody')}
          action={
            <Button size="sm" variant="secondary" onClick={() => setQuery('')}>
              {t('common.clearFilter')}
            </Button>
          }
        />
      ) : (
        <ul data-tour="realm-list" className={gridClass} aria-label={t('realms.picker.listLabel')}>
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
