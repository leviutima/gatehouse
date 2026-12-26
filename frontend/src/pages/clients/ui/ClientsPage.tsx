import { buttonVariants } from '@leviutima/ds'
import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { PageHeader } from '@/shared/ui'
import { ClientsTable } from '@/widgets/clients-table'

interface ClientsPageProps {
  realm: string
}

export function ClientsPage({ realm }: ClientsPageProps) {
  const { t } = useTranslation()
  return (
    <>
      <PageHeader
        title={t('clients.list.title')}
        description={t('clients.list.description')}
        actions={
          <Link
            to="/realms/$realm/clients/new"
            params={{ realm }}
            data-tour="new-client"
            className={buttonVariants({ size: 'sm' })}
          >
            {t('clients.list.create')}
          </Link>
        }
      />
      <ClientsTable realm={realm} />
    </>
  )
}
