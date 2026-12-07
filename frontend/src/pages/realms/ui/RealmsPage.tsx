import { useRouteContext } from '@tanstack/react-router'
import { PageHeader } from '@/shared/ui'
import { RealmPicker } from '@/widgets/realm-picker'

export function RealmsPage() {
  const { user } = useRouteContext({ from: '__root__' })
  return (
    <>
      <PageHeader
        title={`Welcome back, ${user.username}`}
        description="Choose a realm to manage its users, clients and roles. Each realm has its own signing keys, and tokens from one realm are never accepted by another."
      />
      <RealmPicker />
    </>
  )
}
