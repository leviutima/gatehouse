import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { anonymizeUser, deleteUser, userQueryKey, usersQueryKey } from '@/entities/user'
import type { User } from '@/entities/user'
import { apiErrorText } from '@/shared/api'
import { ConfirmAction, WithTip } from '@/shared/ui'

interface RemoveUserProps {
  realm: string
  user: User
  onDeleted(): void
}

export function RemoveUser({ realm, user, onDeleted }: RemoveUserProps) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const anonymize = useMutation({
    mutationFn: () => anonymizeUser(realm, user.id),
    onSuccess: (saved) => {
      queryClient.setQueryData(userQueryKey(realm, user.id), saved)
      return queryClient.invalidateQueries({ queryKey: usersQueryKey(realm) })
    },
  })
  const remove = useMutation({
    mutationFn: () => deleteUser(realm, user.id),
    onSuccess: async () => {
      queryClient.removeQueries({ queryKey: userQueryKey(realm, user.id) })
      await queryClient.invalidateQueries({ queryKey: usersQueryKey(realm) })
      onDeleted()
    },
  })

  return (
    <div className="flex flex-col gap-4">
      {!user.anonymizedAt && (
        <Row
          title={t('users.remove.anonymizeTitle')}
          body={t('users.remove.anonymizeBody')}
          action={
            <WithTip label={t('users.remove.anonymize')} tip={t('tips.user.anonymize')}>
              <ConfirmAction
                label={t('users.remove.anonymize')}
                question={t('users.remove.anonymizeQuestion')}
                failure={apiErrorText(anonymize.error, t, t('users.remove.anonymizeFailed'))}
                status={anonymize}
                onConfirm={() => anonymize.mutate()}
              />
            </WithTip>
          }
        />
      )}
      <Row
        title={t('users.remove.deleteTitle')}
        body={t('users.remove.deleteBody')}
        action={
          <WithTip label={t('users.remove.delete')} tip={t('tips.user.delete')}>
            <ConfirmAction
              label={t('users.remove.delete')}
              question={t('users.remove.deleteQuestion')}
              failure={apiErrorText(remove.error, t, t('users.remove.deleteFailed'))}
              status={remove}
              onConfirm={() => remove.mutate()}
            />
          </WithTip>
        }
      />
    </div>
  )
}

function Row({ title, body, action }: { title: string; body: string; action: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0 max-w-md text-sm">
        <p className="font-medium text-foreground">{title}</p>
        <p className="text-muted-foreground">{body}</p>
      </div>
      {action}
    </div>
  )
}
