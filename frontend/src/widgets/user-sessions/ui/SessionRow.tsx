import { Badge } from '@leviutima/ds'
import { Monitor, Smartphone } from 'lucide-react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { deviceOf } from '@/entities/user-session'
import type { UserSession } from '@/entities/user-session'
import { formatDateTime, formatShortInstant } from '@/shared/lib/date-time'
import { deviceLabel } from '../model/device-label.ts'

interface SessionRowProps {
  session: UserSession
  currentLabel: string
  clientsLabel: string
  children?: ReactNode
}

export function SessionRow({ session, currentLabel, clientsLabel, children }: SessionRowProps) {
  const { t, i18n } = useTranslation()
  const locale = i18n.language
  const device = deviceOf(session.userAgent)
  const Icon = device.mobile ? Smartphone : Monitor
  const details = [
    session.ipAddress ?? t('users.sessions.unknownIp'),
    t('users.sessions.lastSeen', { time: formatShortInstant(session.lastSeenAt, { locale }) }),
    t('users.sessions.started', { time: formatDateTime(session.startedAt, { locale }) }),
  ]

  return (
    <li className="flex flex-wrap items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
      <div className="flex min-w-0 items-start gap-2.5">
        <Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
        <div className="min-w-0 text-sm">
          <p className="flex flex-wrap items-center gap-2 font-medium text-foreground">
            <span title={session.userAgent ?? undefined}>{deviceLabel(device, t)}</span>
            {session.current && <Badge variant="solid">{currentLabel}</Badge>}
            {session.amr.includes('otp') && (
              <Badge variant="outline">{t('users.sessions.mfa')}</Badge>
            )}
          </p>
          <p className="text-muted-foreground">{details.join(' · ')}</p>
          <p className="text-muted-foreground">{clientsLabel}</p>
        </div>
      </div>
      {children}
    </li>
  )
}
