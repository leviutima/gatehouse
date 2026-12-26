import { buttonVariants } from '@leviutima/ds'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { pagination } from '@/shared/lib/pagination'

interface PagerProps {
  page: number
  total: number
  pageSize: number
  renderLink(page: number, className: string, label: string): ReactNode
}

export function Pager({ page, total, pageSize, renderLink }: PagerProps) {
  const { t } = useTranslation()
  const { pages, hasPrevious, hasNext } = pagination(page, total, pageSize)
  if (pages <= 1) {
    return null
  }
  const edge = buttonVariants({ variant: 'ghost', size: 'sm' })
  const step = buttonVariants({ variant: 'secondary', size: 'sm' })

  return (
    <nav
      className="flex flex-wrap items-center justify-center gap-2 text-sm"
      aria-label={t('common.pager.label')}
    >
      {hasPrevious && (
        <>
          {renderLink(1, edge, t('common.pager.first'))}
          {renderLink(page - 1, step, t('common.pager.previous'))}
        </>
      )}
      <span className="px-1 text-muted-foreground tabular-nums">
        {t('common.pager.pageOf', { page, pages })}
      </span>
      {hasNext && (
        <>
          {renderLink(page + 1, step, t('common.pager.next'))}
          {renderLink(pages, edge, t('common.pager.last'))}
        </>
      )}
    </nav>
  )
}
