import { Badge } from '@leviutima/ds'
import { Link } from '@tanstack/react-router'
import { ArrowRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { isAdminRealm, realmMonogram } from '@/entities/realm'
import type { Realm } from '@/entities/realm'
import { cardClass } from './card-class.ts'

export function RealmCard({ realm }: { realm: Realm }) {
  const { t } = useTranslation()
  const admin = isAdminRealm(realm.name)
  const issuerPath = `/realms/${realm.name}`
  return (
    <Link
      to="/realms/$realm/roles"
      params={{ realm: realm.name }}
      className={`${cardClass} surface-raised border-border hover:surface-raised-hover hover:border-muted-foreground/40`}
    >
      <div className="flex items-start justify-between gap-3">
        <span
          aria-hidden
          className="monogram-tile grid size-10 shrink-0 place-items-center rounded-lg border border-border text-base font-semibold text-foreground"
        >
          {realmMonogram(realm)}
        </span>
        {admin && <Badge variant="outline">{t('realms.picker.admin')}</Badge>}
      </div>
      <div className="mt-4 min-w-0">
        <p className="truncate text-sm font-semibold text-foreground" title={realm.name}>
          {realm.name}
        </p>
        <p
          className="mt-0.5 truncate text-sm text-muted-foreground"
          title={realm.displayName || undefined}
        >
          {realm.displayName || t('realms.picker.noDisplayName')}
        </p>
      </div>
      <div className="mt-auto flex items-center gap-3 border-t border-border/70 pt-3 text-xs text-muted-foreground">
        <span className="flex shrink-0 items-center gap-1.5">
          <span
            aria-hidden
            className={`size-1.5 rounded-full ${realm.enabled ? 'bg-foreground ring-2 ring-foreground/15' : 'border border-muted-foreground'}`}
          />
          {realm.enabled ? t('common.enabled') : t('common.disabled')}
          {admin && <span className="sr-only">{t('realms.picker.adminRealm')}</span>}
        </span>
        <code className="ml-auto min-w-0 truncate font-mono text-[11px]" title={issuerPath}>
          {issuerPath}
        </code>
        <ArrowRight
          aria-hidden
          className="size-3.5 shrink-0 -translate-x-1 opacity-0 transition-[translate,opacity] duration-200 group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100 motion-reduce:translate-x-0 motion-reduce:transition-none"
        />
      </div>
    </Link>
  )
}
