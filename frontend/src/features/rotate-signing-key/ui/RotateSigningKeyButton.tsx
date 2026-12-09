import { Alert, Button } from '@leviutima/ds'
import { RefreshCw } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { apiErrorText } from '@/shared/api'
import { WithTip } from '@/shared/ui'
import { useRotateSigningKey } from '../api/use-rotate-signing-key/use-rotate-signing-key.ts'

export function RotateSigningKeyButton({ realm }: { realm: string }) {
  const { t } = useTranslation()
  const rotate = useRotateSigningKey(realm)
  return (
    <div className="flex flex-col items-end gap-2">
      <WithTip label={t('keys.rotate')} tip={t('tips.keys.rotate')}>
        <Button variant="secondary" loading={rotate.isPending} onClick={() => rotate.mutate()}>
          <RefreshCw aria-hidden="true" className="size-4" />
          {t('keys.rotate')}
        </Button>
      </WithTip>
      {rotate.isError && (
        <Alert tone="error">{apiErrorText(rotate.error, t, t('keys.rotateFailed'))}</Alert>
      )}
    </div>
  )
}
