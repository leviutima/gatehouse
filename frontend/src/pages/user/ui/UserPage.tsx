import { Alert, Badge } from '@leviutima/ds'
import type { ReactNode } from 'react'
import { SessionExpiredError } from '@/entities/session'
import { useUserQuery } from '@/entities/user'
import type { User } from '@/entities/user'
import { SetUserPasswordForm } from '@/features/set-user-password'
import { UserRolesEditor } from '@/features/user-roles'
import { UserStatusSwitches } from '@/features/user-status'
import { hasHttpStatus } from '@/shared/api'
import { CopyButton, LoadFailed, PageHeader, Panel } from '@/shared/ui'
import { UserClientRoles } from '@/widgets/user-client-roles'

interface UserPageProps {
  realm: string
  userId: string
}

export function UserPage({ realm, userId }: UserPageProps) {
  const { data, error, isFetching, refetch } = useUserQuery(realm, userId)

  if ((isFetching && !data) || error instanceof SessionExpiredError) {
    return <p className="text-sm text-muted-foreground">Loading user…</p>
  }
  if (hasHttpStatus(error, 404) || hasHttpStatus(error, 400)) {
    return <Alert tone="error">This realm has no such user.</Alert>
  }
  if (!data) {
    return <LoadFailed what="user" onRetry={() => void refetch()} />
  }
  return (
    <>
      <PageHeader
        title={
          <span className="flex min-w-0 items-center gap-3">
            <span className="truncate">{data.username}</span>
            {!data.enabled && <Badge variant="outline">Disabled</Badge>}
          </span>
        }
        description={data.email}
      />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="flex min-w-0 flex-col gap-6">
          <Panel
            title="Status"
            description="A disabled user cannot sign in, and their sessions and refresh tokens stop working."
          >
            <UserStatusSwitches realm={realm} user={data} />
          </Panel>
          <Panel
            title="Password"
            description="Sets a new password right away. The realm password policy applies."
          >
            <SetUserPasswordForm realm={realm} userId={data.id} />
          </Panel>
          <Panel
            title="Realm roles"
            description="Valid in the whole realm. New tokens carry the change; tokens already issued keep their roles until they expire."
          >
            <UserRolesEditor scope={{ realm }} userId={data.id} />
          </Panel>
          <Panel
            title="Client roles"
            description="Roles inside one client. Only that client sees them in its tokens."
          >
            <UserClientRoles realm={realm} userId={data.id} />
          </Panel>
        </div>
        <UserAbout user={data} />
      </div>
    </>
  )
}

function UserAbout({ user }: { user: User }) {
  return (
    <Panel title="About">
      <dl className="flex flex-col gap-4 text-sm">
        <AboutItem label="User ID">
          <span className="flex min-w-0 items-center gap-1">
            <code title={user.id} className="min-w-0 truncate font-mono text-xs">
              {user.id}
            </code>
            <CopyButton value={user.id} label="Copy the user ID" />
          </span>
        </AboutItem>
        <AboutItem label="Username">{user.username}</AboutItem>
        <AboutItem label="Email">
          <span className="block truncate" title={user.email}>
            {user.email}
          </span>
          <span className="text-muted-foreground">
            {user.emailVerified ? 'Verified' : 'Not verified'}
          </span>
        </AboutItem>
        <AboutItem label="Sign-in">
          <Badge variant={user.enabled ? 'solid' : 'outline'}>
            {user.enabled ? 'Enabled' : 'Disabled'}
          </Badge>
        </AboutItem>
      </dl>
    </Panel>
  )
}

function AboutItem({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="mb-1 text-xs font-medium text-muted-foreground">{label}</dt>
      <dd className="min-w-0">{children}</dd>
    </div>
  )
}
