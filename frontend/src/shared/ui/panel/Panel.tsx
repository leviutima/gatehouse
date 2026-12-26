import { useId } from 'react'
import type { ReactNode } from 'react'
import { InfoTip } from '../info-tip/InfoTip.tsx'

interface PanelProps {
  id?: string
  tourId?: string
  title?: string
  description?: ReactNode
  tip?: string
  actions?: ReactNode
  children: ReactNode
}

export function Panel({ id, tourId, title, description, tip, actions, children }: PanelProps) {
  const headingId = useId()
  const hasHeader = title !== undefined || actions !== undefined

  return (
    <section
      id={id}
      data-tour={tourId}
      aria-labelledby={title !== undefined ? headingId : undefined}
      className="min-w-0 scroll-mt-20 rounded-md border border-border bg-background"
    >
      {hasHeader && (
        <header className="flex flex-wrap items-start justify-between gap-3 rounded-t-md border-b border-border bg-subtle px-4 py-3">
          <div className="min-w-0">
            {title !== undefined && (
              <div className="flex items-center gap-1">
                <h2 id={headingId} className="text-sm font-semibold text-foreground">
                  {title}
                </h2>
                {tip && <InfoTip label={title}>{tip}</InfoTip>}
              </div>
            )}
            {description && (
              <p className="mt-0.5 max-w-prose text-sm text-muted-foreground">
                {description}
              </p>
            )}
          </div>
          {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
        </header>
      )}
      <div className="p-4">{children}</div>
    </section>
  )
}
