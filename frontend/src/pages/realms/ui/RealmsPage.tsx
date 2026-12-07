import { useRouteContext } from '@tanstack/react-router'
import { PageHeader } from '@/shared/ui'
import { RealmPicker } from '@/widgets/realm-picker'

export function RealmsPage() {
  const { user } = useRouteContext({ from: '__root__' })
  return (
    <div className="relative isolate">
      <div
        aria-hidden
        className="hero-backdrop pointer-events-none absolute -inset-x-4 -top-8 -z-10 h-72 md:-inset-x-8"
      />
      <div className="pt-4 md:pt-8">
        <PageHeader
          title={`Welcome back, ${user.username}`}
          description="Choose a realm to manage its users, clients and roles. Each realm has its own signing keys, and tokens from one realm are never accepted by another."
        />
      </div>
      <RealmPicker />
    </div>
  )
}
