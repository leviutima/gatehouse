import type { ReactNode } from 'react'

interface ListToolbarProps {
  search: ReactNode
  summary: ReactNode
}

export function ListToolbar({ search, summary }: ListToolbarProps) {
  return (
    <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
      {search}
      <p className="text-sm text-muted-foreground tabular-nums" aria-live="polite">
        {summary}
      </p>
    </div>
  )
}
