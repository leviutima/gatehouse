export const auditCategories = ['access', 'account', 'admin'] as const

export type AuditCategory = (typeof auditCategories)[number]

export const auditEventTypes = [
  'sign_in',
  'sign_in_failed',
  'sign_out',
  'password_reset',
  'profile_updated',
  'email_verified',
  'email_changed',
  'email_change_requested',
  'password_changed',
  'mfa_enabled',
  'mfa_disabled',
  'recovery_codes_renewed',
  'session_ended',
  'other_sessions_ended',
  'user_created',
  'user_updated',
  'user_password_set',
  'user_unlocked',
  'user_mfa_removed',
  'user_anonymized',
  'user_deleted',
  'user_role_assigned',
  'user_role_removed',
  'user_session_ended',
  'user_sessions_ended',
  'role_created',
  'role_deleted',
  'client_created',
  'client_updated',
  'client_secret_rotated',
  'client_tokens_revoked',
  'client_deleted',
  'realm_created',
  'realm_updated',
  'realm_deleted',
  'signing_key_rotated',
  'signing_key_revoked',
] as const

export type AuditEventType = (typeof auditEventTypes)[number]

export function isAuditEventType(type: string): type is AuditEventType {
  return (auditEventTypes as readonly string[]).includes(type)
}
