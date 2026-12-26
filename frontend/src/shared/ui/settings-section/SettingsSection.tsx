import type { ReactNode } from 'react'
import { InfoTip } from '../info-tip/InfoTip.tsx'

interface SettingsSectionProps {
  title: string
  description?: ReactNode
  tip?: string
  tourId?: string
  children: ReactNode
}

export function SettingsSection({
  title,
  description,
  tip,
  tourId,
  children,
}: SettingsSectionProps) {
  return (
    <section
      data-tour={tourId}
      className="grid gap-4 border-b border-border py-8 first:pt-0 last:border-b-0 lg:grid-cols-[18rem_minmax(0,1fr)] lg:gap-10"
    >
      <div>
        <div className="flex items-center gap-1">
          <h2 className="text-sm font-semibold">{title}</h2>
          {tip && <InfoTip label={title}>{tip}</InfoTip>}
        </div>
        {description && (
          <p className="mt-1 text-sm text-muted-foreground">{description}</p>
        )}
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  )
}
