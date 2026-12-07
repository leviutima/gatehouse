import { useRouteContext } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { PageHeader } from '@/shared/ui'
import { RealmPicker } from '@/widgets/realm-picker'

export function RealmsPage() {
  const { t } = useTranslation()
  const { user } = useRouteContext({ from: '__root__' })
  return (
    <div className="relative isolate">
      <div
        aria-hidden
        className="hero-backdrop pointer-events-none absolute -inset-x-4 -top-8 -z-10 h-72 md:-inset-x-8"
      />
      <div className="pt-4 md:pt-8">
        <PageHeader
          title={t('realms.home.welcome', { username: user.username })}
          description={t('realms.home.description')}
        />
      </div>
      <RealmPicker />
    </div>
  )
}
