import { useTranslation } from 'react-i18next'
import type { AuditCategory } from '@/entities/audit-event'
import { PageHeader } from '@/shared/ui'
import { AuditTable } from '@/widgets/audit-table'

interface RealmAuditPageProps {
  realm: string
  page: number
  category?: AuditCategory
  userId?: string
}

export function RealmAuditPage({ realm, page, category, userId }: RealmAuditPageProps) {
  const { t } = useTranslation()
  return (
    <>
      <PageHeader title={t('audit.title')} description={t('audit.description')} />
      <div data-tour="audit-events">
        <AuditTable realm={realm} page={page} category={category} userId={userId} />
      </div>
    </>
  )
}
