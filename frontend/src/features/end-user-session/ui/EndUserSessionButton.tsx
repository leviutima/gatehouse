import { useTranslation } from 'react-i18next'
import { ConfirmAction } from '@/shared/ui'
import { useEndUserSession } from '../api/use-end-user-session/use-end-user-session.ts'

interface EndUserSessionButtonProps {
  realm: string
  userId: string
  sessionId: string
  current: boolean
}

export function EndUserSessionButton({
  realm,
  userId,
  sessionId,
  current,
}: EndUserSessionButtonProps) {
  const { t } = useTranslation()
  const end = useEndUserSession(realm, userId)
  return (
    <ConfirmAction
      label={t('users.sessions.end')}
      question={current ? t('users.sessions.endCurrentQuestion') : t('users.sessions.endQuestion')}
      failure={t('users.sessions.endFailed')}
      status={end}
      onConfirm={() => end.mutate(sessionId)}
    />
  )
}
