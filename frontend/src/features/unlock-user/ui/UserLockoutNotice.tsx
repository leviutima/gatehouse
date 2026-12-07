import { Alert, Button } from '@leviutima/ds'
import { LockKeyhole } from 'lucide-react'
import { Trans, useTranslation } from 'react-i18next'
import { apiErrorText } from '@/shared/api'
import { formatDateTime, formatShortInstant } from '@/shared/lib/date-time'
import { formatDuration } from '@/shared/lib/duration'
import { WithTip } from '@/shared/ui'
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
  const { t, i18n } = useTranslation()
  const unlock = useUnlockUser(realm, userId)
  const locale = i18n.language

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-subtle px-3 py-2.5">
        <div className="flex min-w-0 items-start gap-2.5">
          <LockKeyhole aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
          <div className="min-w-0 text-sm">
            <p className="font-medium text-foreground">
              <Trans
                i18nKey="users.lockout.lockedUntil"
                values={{ time: formatShortInstant(until, { locale }) }}
                components={{
                  time: <time dateTime={until} title={formatDateTime(until, { locale })} />,
                }}
              />
            </p>
            <p className="text-muted-foreground">
              {t('users.lockout.body', {
                count: failures,
                duration: formatDuration(remainingMinutes * 60, locale),
              })}
            </p>
          </div>
        </div>
        <WithTip label={t('users.lockout.unlock')} tip={t('tips.user.unlock')}>
          <Button
            variant="secondary"
            size="sm"
            loading={unlock.isPending}
            onClick={() => unlock.mutate()}
          >
            {t('users.lockout.unlock')}
          </Button>
        </WithTip>
      </div>
      {unlock.isError && (
        <Alert tone="error">
          {apiErrorText(unlock.error, t, t('users.lockout.failed'))}
        </Alert>
      )}
    </div>
  )
}
