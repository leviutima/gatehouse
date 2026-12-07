import { Alert, Button } from '@leviutima/ds'
import { LockKeyhole } from 'lucide-react'
import { apiErrorMessage } from '@/shared/api'
import { formatDateTime, formatShortInstant } from '@/shared/lib/date-time'
import { formatDuration } from '@/shared/lib/duration'
import { useUnlockUser } from '../api/use-unlock-user/use-unlock-user.ts'

interface UserLockoutNoticeProps {
  realm: string
  userId: string
  until: string
  remainingMinutes: number
  failures: number
}

export function UserLockoutNotice({
  realm,
  userId,
  until,
  remainingMinutes,
  failures,
}: UserLockoutNoticeProps) {
  const unlock = useUnlockUser(realm, userId)

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-subtle px-3 py-2.5">
        <div className="flex min-w-0 items-start gap-2.5">
          <LockKeyhole aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
          <div className="min-w-0 text-sm">
            <p className="font-medium text-foreground">
              Locked until{' '}
              <time dateTime={until} title={formatDateTime(until)}>
                {formatShortInstant(until)}
              </time>
            </p>
            <p className="text-muted-foreground">
              Ends in {formatDuration(remainingMinutes * 60)}, after {failures} wrong{' '}
              {failures === 1 ? 'password' : 'passwords'} in a row. Until then their sign-in page only says the credentials did not work.
            </p>
          </div>
        </div>
        <Button
          variant="secondary"
          size="sm"
          loading={unlock.isPending}
          onClick={() => unlock.mutate()}
        >
          Unlock
        </Button>
      </div>
      {unlock.isError && (
        <Alert tone="error">
          {apiErrorMessage(unlock.error) ?? 'The user could not be unlocked. Try again.'}
        </Alert>
      )}
    </div>
  )
}
