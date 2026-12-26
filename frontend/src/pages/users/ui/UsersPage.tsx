import { buttonVariants } from '@leviutima/ds'
import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { PageHeader } from '@/shared/ui'
import { UsersTable } from '@/widgets/users-table'

interface UsersPageProps {
  realm: string
  page: number
  search: string
}

export function UsersPage({ realm, page, search }: UsersPageProps) {
  const { t } = useTranslation()
  return (
    <>
      <PageHeader
        title={t('users.list.title')}
        description={t('users.list.description')}
        actions={
          <Link
            to="/realms/$realm/users/new"
            params={{ realm }}
            data-tour="new-user"
            className={buttonVariants({ size: 'sm' })}
          >
            {t('users.list.create')}
          </Link>
        }
      />
      <UsersTable realm={realm} page={page} search={search} />
    </>
  )
}
