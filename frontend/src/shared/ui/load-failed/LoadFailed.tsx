import { Alert, Button } from '@leviutima/ds'
import { useTranslation } from 'react-i18next'

interface LoadFailedProps {
  message: string
  onRetry(): void
}

export function LoadFailed({ message, onRetry }: LoadFailedProps) {
  const { t } = useTranslation()
  return (
    <div className="flex flex-col items-start gap-4">
      <Alert tone="error" className="w-full">
        {message}
      </Alert>
      <Button variant="secondary" onClick={onRetry}>
        {t('common.tryAgain')}
      </Button>
    </div>
  )
}
