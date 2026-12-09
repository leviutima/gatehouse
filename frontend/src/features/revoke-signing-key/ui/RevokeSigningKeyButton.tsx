import { useTranslation } from 'react-i18next'
import { ConfirmAction } from '@/shared/ui'
import { useRevokeSigningKey } from '../api/use-revoke-signing-key/use-revoke-signing-key.ts'

interface RevokeSigningKeyButtonProps {
  realm: string
  kid: string
}

export function RevokeSigningKeyButton({ realm, kid }: RevokeSigningKeyButtonProps) {
  const { t } = useTranslation()
  const revoke = useRevokeSigningKey(realm)
  return (
    <ConfirmAction
      label={t('keys.revoke')}
      question={t('keys.revokeQuestion')}
      failure={t('keys.revokeFailed')}
      status={revoke}
      onConfirm={() => revoke.mutate(kid)}
    />
  )
}
