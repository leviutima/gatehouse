export const AUDIT_CATEGORIES = ['access', 'account', 'admin'] as const;

export type AuditCategory = (typeof AUDIT_CATEGORIES)[number];

const EVENTS = {
  sign_in: 'access',
  sign_in_failed: 'access',
  sign_out: 'access',
  password_reset: 'access',
  profile_updated: 'account',
  email_verified: 'account',
  email_changed: 'account',
  email_change_requested: 'account',
  password_changed: 'account',
  mfa_enabled: 'account',
  mfa_disabled: 'account',
  recovery_codes_renewed: 'account',
  session_ended: 'account',
  other_sessions_ended: 'account',
  user_created: 'admin',
  user_updated: 'admin',
  user_password_set: 'admin',
  user_unlocked: 'admin',
  user_mfa_removed: 'admin',
  user_anonymized: 'admin',
  user_deleted: 'admin',
  user_role_assigned: 'admin',
  user_role_removed: 'admin',
  user_session_ended: 'admin',
  user_sessions_ended: 'admin',
  role_created: 'admin',
  role_deleted: 'admin',
  client_created: 'admin',
  client_updated: 'admin',
  client_secret_rotated: 'admin',
  client_tokens_revoked: 'admin',
  client_deleted: 'admin',
  realm_created: 'admin',
  realm_updated: 'admin',
  realm_deleted: 'admin',
  signing_key_rotated: 'admin',
  signing_key_revoked: 'admin',
} as const satisfies Record<string, AuditCategory>;

export type AuditEventType = keyof typeof EVENTS;

export const AUDIT_EVENT_TYPES = Object.keys(EVENTS) as AuditEventType[];

export function auditCategoryOf(type: AuditEventType): AuditCategory {
  return EVENTS[type];
}

export function auditTypesOf(category: AuditCategory): AuditEventType[] {
  return AUDIT_EVENT_TYPES.filter((type) => EVENTS[type] === category);
}
