import { useTranslation } from 'react-i18next'
import { ConfirmAction } from '@/shared/ui'
import { useEndOtherSessions } from '../api/use-end-own-session/use-end-own-session.ts'

interface EndOtherSessionsButtonProps {
  realm: string
}

export function EndOtherSessionsButton({ realm }: EndOtherSessionsButtonProps) {
  const { t } = useTranslation()
  const endOthers = useEndOtherSessions(realm)
  return (
    <ConfirmAction
      label={t('account.sessions.endOthers')}
      question={t('account.sessions.endOthersQuestion')}
      failure={t('users.sessions.endAllFailed')}
      status={endOthers}
      onConfirm={() => endOthers.mutate()}
    />
  )
}
