import type { ReactNode } from 'react'
import { InfoTip } from '../info-tip/InfoTip.tsx'

interface WithTipProps {
  label: string
  tip: string
  children: ReactNode
}

export function WithTip({ label, tip, children }: WithTipProps) {
  return (
    <span className="inline-flex max-w-full items-start gap-1">
      {children}
      <InfoTip label={label}>{tip}</InfoTip>
    </span>
  )
}
