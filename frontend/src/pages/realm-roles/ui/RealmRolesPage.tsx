import { Trans, useTranslation } from 'react-i18next'
import { CreateRoleForm } from '@/features/create-role'
import { PageHeader } from '@/shared/ui'
import { RolesTable } from '@/widgets/roles-table'

interface RealmRolesPageProps {
  realm: string
}

export function RealmRolesPage({ realm }: RealmRolesPageProps) {
  const { t } = useTranslation()
  const scope = { realm }
  return (
    <>
      <PageHeader
        title={t('roles.realmPage.title')}
        description={
          <Trans
            i18nKey="roles.realmPage.description"
            components={{ code: <code className="font-mono" /> }}
          />
        }
      />
      <CreateRoleForm scope={scope} />
      <RolesTable scope={scope} />
    </>
  )
}
