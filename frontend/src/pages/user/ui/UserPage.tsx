import { Alert, Badge } from '@leviutima/ds'
import type { ReactNode } from 'react'
import { useRealmQuery } from '@/entities/realm'
import { SessionExpiredError } from '@/entities/session'
import { lockStatus, useUserQuery } from '@/entities/user'
import type { LockStatus, User } from '@/entities/user'
import { SetUserPasswordForm } from '@/features/set-user-password'
import { UserLockoutNotice } from '@/features/unlock-user'
import { UserRolesEditor } from '@/features/user-roles'
import { UserStatusSwitches } from '@/features/user-status'
import { hasHttpStatus } from '@/shared/api'
import { formatDateTime, formatShortInstant } from '@/shared/lib/date-time'
import { useNow } from '@/shared/lib/use-now'
import { CopyButton, LoadFailed, PageHeader, Panel } from '@/shared/ui'
import { UserClientRoles } from '@/widgets/user-client-roles'

interface UserPageProps {
  realm: string
  userId: string
}

export function UserPage({ realm, userId }: UserPageProps) {
  const { data, error, isFetching, refetch } = useUserQuery(realm, userId)
  const { data: realmData } = useRealmQuery(realm)
  const now = useNow(15_000)

  if ((isFetching && !data) || error instanceof SessionExpiredError) {
    return <p className="text-sm text-muted-foreground">Loading user…</p>
  }
  if (hasHttpStatus(error, 404) || hasHttpStatus(error, 400)) {
    return <Alert tone="error">This realm has no such user.</Alert>
  }
  if (!data) {
    return <LoadFailed what="user" onRetry={() => void refetch()} />
  }
  const lock: LockStatus =
    realmData?.bruteForceProtected === false
      ? { locked: false, failures: data.loginFailures }
      : lockStatus(data, now)

  return (
    <>
      <PageHeader
        title={
          <span className="flex min-w-0 items-center gap-3">
            <span className="truncate">{data.username}</span>
            {!data.enabled && <Badge variant="outline">Disabled</Badge>}
            {lock.locked && <Badge variant="outline">Locked</Badge>}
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
            <div className="flex flex-col gap-4">
              {lock.locked && (
                <UserLockoutNotice
                  realm={realm}
                  userId={data.id}
                  until={lock.until}
                  remainingMinutes={lock.remainingMinutes}
                  failures={lock.failures}
                />
              )}
              <UserStatusSwitches realm={realm} user={data} />
              {!lock.locked && lock.failures > 0 && (
                <p className="text-sm text-muted-foreground">
                  {lock.failures} failed sign-in{' '}
                  {lock.failures === 1 ? 'attempt' : 'attempts'} in a row. The count resets at their next successful sign-in.
                </p>
              )}
            </div>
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
        <UserAbout user={data} lock={lock} />
      </div>
    </>
  )
}

function UserAbout({ user, lock }: { user: User; lock: LockStatus }) {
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
          <span className="flex flex-wrap items-center gap-2">
            <Badge variant={user.enabled ? 'solid' : 'outline'}>
              {user.enabled ? 'Enabled' : 'Disabled'}
            </Badge>
            {lock.locked && <Badge variant="outline">Locked</Badge>}
          </span>
          {lock.locked ? (
            <span className="mt-1 block text-muted-foreground">
              Until{' '}
              <time dateTime={lock.until} title={formatDateTime(lock.until)}>
                {formatShortInstant(lock.until)}
              </time>
            </span>
          ) : (
            lock.failures > 0 && (
              <span className="mt-1 block text-muted-foreground">
                {lock.failures} failed {lock.failures === 1 ? 'attempt' : 'attempts'}
              </span>
            )
          )}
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
