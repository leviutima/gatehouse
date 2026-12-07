import { useNavigate } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { CreateRealmForm } from '@/features/create-realm'
import { PageHeader } from '@/shared/ui'

export function NewRealmPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  return (
    <>
      <PageHeader title={t('realms.create.title')} />
      <CreateRealmForm
        onCreated={(realm) =>
          void navigate({ to: '/realms/$realm/roles', params: { realm: realm.name } })
        }
      />
    </>
  )
}
