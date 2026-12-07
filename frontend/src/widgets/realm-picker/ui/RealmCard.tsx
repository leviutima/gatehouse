import { Badge } from '@leviutima/ds'
import { Link } from '@tanstack/react-router'
import { isAdminRealm, realmMonogram } from '@/entities/realm'
import type { Realm } from '@/entities/realm'
import { cardClass } from './card-class.ts'

export function RealmCard({ realm }: { realm: Realm }) {
  const admin = isAdminRealm(realm.name)
  return (
    <Link
      to="/realms/$realm/roles"
      params={{ realm: realm.name }}
      className={`${cardClass} bg-background hover:border-muted-foreground/40 hover:bg-subtle`}
    >
      <div className="flex items-start justify-between gap-3">
        <span
          aria-hidden
          className="grid size-11 shrink-0 place-items-center rounded-md border border-border bg-subtle text-lg font-semibold text-foreground group-hover:bg-background"
        >
          {realmMonogram(realm)}
        </span>
        {admin && <Badge variant="outline">Admin</Badge>}
      </div>
      <div className="mt-4 min-w-0">
        <p className="truncate text-sm font-semibold text-foreground" title={realm.name}>
          {realm.name}
        </p>
        <p
          className="truncate text-sm text-muted-foreground"
          title={realm.displayName || undefined}
        >
          {realm.displayName || 'No display name'}
        </p>
      </div>
      <div className="mt-auto flex items-center gap-1.5 pt-3 text-xs text-muted-foreground">
        <span
          aria-hidden
          className={`size-1.5 rounded-full ${realm.enabled ? 'bg-foreground' : 'border border-muted-foreground'}`}
        />
        {realm.enabled ? 'Enabled' : 'Disabled'}
        {admin && <span className="sr-only">, admin realm</span>}
      </div>
    </Link>
  )
}
