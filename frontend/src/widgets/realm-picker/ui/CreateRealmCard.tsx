import { Link } from '@tanstack/react-router'
import { Plus } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { cardClass } from './card-class.ts'

export function CreateRealmCard() {
  const { t } = useTranslation()
  return (
    <Link
      to="/realms/new"
      data-tour="create-realm"
      className={`${cardClass} items-center justify-center gap-2 border-dashed border-border text-center text-muted-foreground hover:surface-raised hover:border-muted-foreground/60 hover:text-foreground`}
    >
      <span className="grid size-10 place-items-center rounded-lg border border-dashed border-current transition-colors duration-200 group-hover:monogram-tile group-hover:border-solid group-hover:border-border motion-reduce:transition-none">
        <Plus className="size-5" strokeWidth={1.75} />
      </span>
      <span className="mt-1 text-sm font-medium">{t('realms.picker.create')}</span>
      <span className="text-xs">{t('realms.picker.createHint')}</span>
    </Link>
  )
}
