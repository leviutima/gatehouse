import { Button } from '@leviutima/ds'
import { Compass } from 'lucide-react'
import { useTranslation } from 'react-i18next'

interface TourButtonProps {
  onStart(): void
}

export function TourButton({ onStart }: TourButtonProps) {
  const { t } = useTranslation()
  return (
    <Button
      variant="ghost"
      size="sm"
      data-tour="tour-button"
      title={t('tour.start')}
      onClick={onStart}
    >
      <Compass aria-hidden className="size-3.5" strokeWidth={1.75} />
      {t('tour.button')}
    </Button>
  )
}
