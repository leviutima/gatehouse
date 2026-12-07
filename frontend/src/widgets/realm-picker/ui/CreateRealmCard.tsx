import { Link } from '@tanstack/react-router'
import { Plus } from 'lucide-react'
import { cardClass } from './card-class.ts'

export function CreateRealmCard() {
  return (
    <Link
      to="/realms/new"
      className={`${cardClass} items-center justify-center gap-2 border-dashed text-center text-muted-foreground hover:border-muted-foreground/60 hover:text-foreground`}
    >
      <span className="grid size-11 place-items-center rounded-md border border-dashed border-current">
        <Plus className="size-5" strokeWidth={1.75} />
      </span>
      <span className="text-sm font-medium">Create realm</span>
      <span className="text-xs">Its own users, clients and keys</span>
    </Link>
  )
}
