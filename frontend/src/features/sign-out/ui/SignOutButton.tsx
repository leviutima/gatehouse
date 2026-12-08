import { Button } from '@leviutima/ds'
import { useTranslation } from 'react-i18next'
import { useSession } from '@/entities/session'

export function SignOutButton() {
  const { t } = useTranslation()
  const session = useSession()

  return (
    <Button variant="ghost" size="sm" onClick={() => void session.logout()}>
      {t('shell.signOut')}
    </Button>
  )
}
