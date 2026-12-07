import { useTranslation } from 'react-i18next'
import { useRealmQuery } from '@/entities/realm'
import { RealmSettingsForm } from '@/features/realm-settings'
import { PageHeader } from '@/shared/ui'

interface RealmSettingsPageProps {
  realm: string
}

export function RealmSettingsPage({ realm }: RealmSettingsPageProps) {
  const { t } = useTranslation()
  const { data } = useRealmQuery(realm)
  if (!data) {
    return null
  }
  return (
    <>
      <PageHeader
        title={t('realms.settings.title')}
        description={t(`realms.settings.description.${data.loginIdentifier}`)}
      />
      <RealmSettingsForm key={data.id} realm={data} />
    </>
  )
}
