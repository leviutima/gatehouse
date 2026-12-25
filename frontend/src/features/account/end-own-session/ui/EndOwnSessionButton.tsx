import { useTranslation } from 'react-i18next'
import { ConfirmAction } from '@/shared/ui'
import { useEndOwnSession } from '../api/use-end-own-session/use-end-own-session.ts'

interface EndOwnSessionButtonProps {
  realm: string
  sessionId: string
}

export function EndOwnSessionButton({ realm, sessionId }: EndOwnSessionButtonProps) {
  const { t } = useTranslation()
  const end = useEndOwnSession(realm)
  return (
    <ConfirmAction
      label={t('users.sessions.end')}
      question={t('account.sessions.endQuestion')}
      failure={t('users.sessions.endFailed')}
      status={end}
      onConfirm={() => end.mutate(sessionId)}
    />
  )
}
