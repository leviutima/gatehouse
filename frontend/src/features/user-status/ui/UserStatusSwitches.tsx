import { Alert, Switch } from '@leviutima/ds'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { updateUser, userQueryKey, usersQueryKey } from '@/entities/user'
import type { User, UserStatus } from '@/entities/user'
import { apiErrorCode, apiErrorText } from '@/shared/api'
import { WithTip } from '@/shared/ui'

interface UserStatusSwitchesProps {
  realm: string
  user: User
}

export function UserStatusSwitches({ realm, user }: UserStatusSwitchesProps) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const update = useMutation({
    mutationFn: (changes: Partial<UserStatus>) => updateUser(realm, user.id, changes),
    onSuccess: (saved) => {
      queryClient.setQueryData(userQueryKey(realm, user.id), saved)
      return queryClient.invalidateQueries({
        queryKey: [...usersQueryKey(realm), 'page'],
      })
    },
  })

  const failure =
    apiErrorCode(update.error) === 'last_realm_admin'
      ? t('users.status.lastAdmin')
      : apiErrorText(update.error, t, t('users.status.failed'))

  return (
    <div className="flex flex-col gap-3">
      <WithTip label={t('users.status.enabled')} tip={t('tips.user.enabled')}>
        <Switch
          label={t('users.status.enabled')}
          checked={user.enabled}
          disabled={update.isPending}
          onChange={(event) => update.mutate({ enabled: event.target.checked })}
        />
      </WithTip>
      <WithTip label={t('users.status.emailVerified')} tip={t('tips.user.emailVerified')}>
        <Switch
          label={t('users.status.emailVerified')}
          checked={user.emailVerified}
          disabled={update.isPending}
          onChange={(event) => update.mutate({ emailVerified: event.target.checked })}
        />
      </WithTip>
      {update.isError && <Alert tone="error">{failure}</Alert>}
    </div>
  )
}
