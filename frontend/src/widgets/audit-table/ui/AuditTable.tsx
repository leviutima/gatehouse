import {
  Button,
  buttonVariants,
  Select,
  Table,
  TableBody,
  TableHead,
  TableHeader,
  TableRow,
} from '@leviutima/ds'
import { Link, useNavigate } from '@tanstack/react-router'
import { ScrollText } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { auditCategories, useAuditEventsQuery } from '@/entities/audit-event'
import type { AuditCategory } from '@/entities/audit-event'
import { SessionExpiredError } from '@/entities/session'
import { EmptyState, ListToolbar, LoadFailed, Pager } from '@/shared/ui'
import { AuditRow } from './AuditRow.tsx'

const PAGE_SIZE = 50

interface AuditTableProps {
  realm: string
  page: number
  category?: AuditCategory
  userId?: string
}

export function AuditTable({ realm, page, category, userId }: AuditTableProps) {
  const { t } = useTranslation()
  const navigate = useNavigate({ from: '/realms/$realm/audit' })
  const { data, error, isFetching, refetch } = useAuditEventsQuery(realm, {
    offset: (page - 1) * PAGE_SIZE,
    limit: PAGE_SIZE,
    category,
    userId,
  })

  if ((isFetching && !data) || error instanceof SessionExpiredError) {
    return <p className="text-sm text-muted-foreground">{t('audit.loading')}</p>
  }
  if (!data) {
    return <LoadFailed message={t('audit.loadFailed')} onRetry={() => void refetch()} />
  }

  const pageLink = (target: number) => ({
    to: '/realms/$realm/audit' as const,
    params: { realm },
    search: { page: target > 1 ? target : undefined, category, userId },
  })

  return (
    <div className="flex flex-col gap-4">
      <div>
        <ListToolbar
          search={
            <div className="flex flex-wrap items-center gap-2">
              <Select
                aria-label={t('audit.filterLabel')}
                className="w-auto"
                value={category ?? ''}
                onChange={(event) => {
                  const chosen = auditCategories.find((item) => item === event.target.value)
                  void navigate({ search: { category: chosen, userId } })
                }}
              >
                <option value="">{t('audit.categories.all')}</option>
                {auditCategories.map((item) => (
                  <option key={item} value={item}>
                    {t(`audit.categories.${item}`)}
                  </option>
                ))}
              </Select>
              {userId && (
                <>
                  <span className="text-sm text-muted-foreground">{t('audit.oneUser')}</span>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => void navigate({ search: { category } })}
                  >
                    {t('audit.allUsers')}
                  </Button>
                </>
              )}
            </div>
          }
          summary={t('audit.count', { count: data.total })}
        />
        {data.events.length === 0 ? (
          <EmptyState
            icon={ScrollText}
            title={page > 1 ? t('audit.emptyPageTitle', { page }) : t('audit.emptyTitle')}
            description={page > 1 ? t('audit.emptyPageBody') : t('audit.emptyBody')}
            action={
              page > 1 && (
                <Link
                  {...pageLink(1)}
                  className={buttonVariants({ variant: 'secondary', size: 'sm' })}
                >
                  {t('audit.firstPage')}
                </Link>
              )
            }
          />
        ) : (
          <Table>
            <TableHeader className="bg-subtle">
              <TableRow>
                <TableHead className="w-44">{t('audit.when')}</TableHead>
                <TableHead>{t('audit.event')}</TableHead>
                <TableHead className="w-48">{t('audit.who')}</TableHead>
                <TableHead className="w-48">{t('audit.where')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.events.map((event) => (
                <AuditRow key={event.id} realm={realm} event={event} />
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
