import { TableCell, TableRow } from '@leviutima/ds'
import { Link } from '@tanstack/react-router'
import { Trans, useTranslation } from 'react-i18next'
import type { AuditEvent } from '@/entities/audit-event'
import { deviceLabel, deviceOf } from '@/entities/user-session'
import { formatDateTime } from '@/shared/lib/date-time'
import { eventDetails, eventLabel, roleChangeOf } from '../model/event-details/event-details.ts'

const DELETED = 'user_deleted'

interface AuditRowProps {
  realm: string
  event: AuditEvent
}

export function AuditRow({ realm, event }: AuditRowProps) {
  const { t, i18n } = useTranslation()
  const { actor, user } = event
  const details = eventDetails(event, t)
  const roleChange = roleChangeOf(event)
  const aboutSomeoneElse = user && user.id !== actor?.id

  return (
    <TableRow>
      <TableCell className="align-top whitespace-nowrap text-muted-foreground">
        <time dateTime={event.createdAt}>
          {formatDateTime(event.createdAt, { locale: i18n.language })}
        </time>
      </TableCell>
      <TableCell className="align-top">
        {roleChange && user ? (
          <span className="font-medium">
            <Trans
              i18nKey={`audit.roleChanges.${roleChange}`}
              components={{
                subject: <Subject name={event.subject} />,
                user: <UserLink realm={realm} user={user} />,
              }}
            />
          </span>
        ) : (
          <>
            <span className="font-medium">{eventLabel(event.type, t)}</span>
            {event.subject && (
              <>
                {' '}
                <Subject name={event.subject} />
              </>
            )}
            {aboutSomeoneElse && (
              <>
                {' '}
                {event.type === DELETED ? (
                  t('audit.removedUser')
                ) : (
                  <UserLink realm={realm} user={user} />
                )}
              </>
            )}
          </>
        )}
        {details && <span className="block text-muted-foreground">{details}</span>}
      </TableCell>
      <TableCell className="align-top">
        {!actor ? (
          <span className="text-muted-foreground">{t('audit.unknownActor')}</span>
        ) : actor.id && actor.realm === realm ? (
          <UserLink realm={realm} user={{ id: actor.id, name: actor.name }} />
        ) : (
          <>
            {actor.name ?? t('audit.removedUser')}
            {actor.realm !== realm && (
              <span className="block text-muted-foreground">
                {t('audit.fromRealm', { realm: actor.realm })}
              </span>
            )}
          </>
        )}
      </TableCell>
      <TableCell className="align-top text-muted-foreground">
        {event.ipAddress ?? t('common.empty')}
        {event.userAgent && (
          <span className="block" title={event.userAgent}>
            {deviceLabel(deviceOf(event.userAgent), t)}
          </span>
        )}
      </TableCell>
    </TableRow>
  )
}

function Subject({ name }: { name: string | null }) {
  return <code className="font-mono text-xs font-normal">{name}</code>
}

function UserLink({ realm, user }: { realm: string; user: { id: string; name: string | null } }) {
  const { t } = useTranslation()
  if (user.name === null) {
    return <span className="font-normal text-muted-foreground">{t('audit.removedUser')}</span>
  }
  return (
    <Link
      to="/realms/$realm/users/$userId"
      params={{ realm, userId: user.id }}
      className="font-normal underline-offset-4 hover:underline"
    >
      {user.name}
    </Link>
  )
}
