import type { TFunction } from 'i18next'
import { isAuditEventType } from '@/entities/audit-event'
import type { AuditEvent } from '@/entities/audit-event'

const detailKeys = [
  'pwd',
  'otp',
  'wrong_password',
  'wrong_code',
  'unknown_user',
  'disabled',
  'locked',
  'email_unverified',
  'name',
  'displayName',
  'enabled',
  'emailVerified',
  'redirectUris',
  'postLogoutRedirectUris',
  'webOrigins',
  'grantTypes',
  'requireDpop',
  'nativeLogin',
  'passwordMinLength',
  'accessTokenLifespan',
  'sessionIdleTimeout',
  'sessionMaxLifespan',
  'bruteForceProtected',
  'maxLoginFailures',
  'lockoutDuration',
  'otpRequired',
  'emailVerificationRequired',
  'keyRotationDays',
] as const

const roleChanges = ['user_role_assigned', 'user_role_removed'] as const

export function roleChangeOf({
  type,
  subject,
  user,
}: AuditEvent): (typeof roleChanges)[number] | undefined {
  return subject && user ? roleChanges.find((change) => change === type) : undefined
}

export function eventLabel(type: string, t: TFunction): string {
  return isAuditEventType(type) ? t(`audit.events.${type}`) : type
}

export function eventDetails({ details, clientId }: AuditEvent, t: TFunction): string {
  const labels = details.map((detail) => {
    const known = detailKeys.find((key) => key === detail)
    return known ? t(`audit.details.${known}`) : detail
  })
  const list = labels.join(', ')
  const client = clientId ? t('audit.viaClient', { client: clientId }) : ''
  return [list, client].filter(Boolean).join(' · ')
}
