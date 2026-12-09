import { useTranslation } from 'react-i18next'
import { ConfirmAction, WithTip } from '@/shared/ui'
import { useEndAllUserSessions } from '../api/use-end-user-session/use-end-user-session.ts'

interface EndAllUserSessionsButtonProps {
  realm: string
  userId: string
  includesCurrent: boolean
}

export function EndAllUserSessionsButton({
  realm,
  userId,
  includesCurrent,
}: EndAllUserSessionsButtonProps) {
  const { t } = useTranslation()
  const endAll = useEndAllUserSessions(realm, userId)
  return (
    <WithTip label={t('users.sessions.endAll')} tip={t('tips.user.endAllSessions')}>
      <ConfirmAction
        label={t('users.sessions.endAll')}
        question={
          includesCurrent
            ? t('users.sessions.endAllCurrentQuestion')
            : t('users.sessions.endAllQuestion')
        }
        failure={t('users.sessions.endAllFailed')}
        status={endAll}
        onConfirm={() => endAll.mutate()}
      />
    </WithTip>
  )
}
