import { useNavigate } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { useRealmQuery } from '@/entities/realm'
import { DeleteRealm } from '@/features/removal/delete-realm'
import { RealmSettingsForm } from '@/features/realm-settings'
import { PageHeader, SettingsSection } from '@/shared/ui'
import { AccountAddress } from './AccountAddress.tsx'

interface RealmSettingsPageProps {
  realm: string
}

export function RealmSettingsPage({ realm }: RealmSettingsPageProps) {
  const { t } = useTranslation()
  const { data } = useRealmQuery(realm)
  const navigate = useNavigate()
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
      <AccountAddress realm={data.name} />
      <SettingsSection
        title={t('realms.delete.title')}
        description={t('realms.delete.description')}
      >
        {data.name === 'master' ? (
          <p className="text-sm text-muted-foreground">{t('realms.delete.master')}</p>
        ) : (
          <DeleteRealm realm={data.name} onDeleted={() => void navigate({ to: '/realms' })} />
        )}
      </SettingsSection>
    </>
  )
}
