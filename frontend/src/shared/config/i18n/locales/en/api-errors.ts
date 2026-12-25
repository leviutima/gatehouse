import type { Messages } from '../../resources/resources.ts'

export const apiErrors: Messages['apiErrors'] = {
  user_anonymized: 'This user was anonymized and can no longer be changed.',
  cannot_remove_yourself: 'You cannot delete or anonymize your own account. Ask another admin.',
  protected_client: 'Gatehouse itself uses this client, so it cannot be deleted.',
  master_realm_cannot_be_deleted: 'The master realm cannot be deleted.',
  session_not_found: 'This session has already ended.',
  active_signing_key_cannot_be_revoked:
    'The active key cannot be revoked. Rotate first, then revoke the old one.',
  signing_key_not_found: 'This key no longer exists in the realm.',
  weak_password:
    'The password does not meet the realm policy: it must be {{min}} to {{max}} characters long.',
  invalid_username:
    'The username must be 3 to 64 characters long and use only letters, digits, ".", "_" and "-".',
  username_required: 'This realm identifies users by username, so enter one.',
  invalid_role_name:
    'The role name must be 1 to 64 letters, digits, dots, underscores, colons or hyphens, starting with a letter or digit.',
  user_already_exists: 'This realm already has a user with this username or email.',
  realm_already_exists: 'There is already a realm with this name.',
  client_already_exists: 'This realm already has a client with this client ID.',
  role_already_exists: 'There is already a role with this name.',
  mail_not_configured:
    'Gatehouse has no email server configured, so it cannot send the verification link.',
  own_email_not_verified:
    'Your own email is not verified yet, and you would lose access to this realm. Mark it as verified on your user page first.',
  last_realm_admin: 'This change would leave the realm without an enabled admin.',
  wrong_password: 'The current password is wrong.',
  email_unchanged: 'This is already the confirmed email of your account.',
  email_link_too_soon: 'A link was sent less than a minute ago. Wait a little and try again.',
  account_locked: 'Too many wrong attempts in a row. Wait a few minutes and try again.',
  invalid_otp_code: 'The code is wrong or has expired. Enter the one the app shows now.',
  otp_setup_expired: 'The setup took too long. Cancel and start again.',
  otp_already_configured: 'The account already has an authenticator app.',
  otp_not_configured: 'The account has no authenticator app.',
  otp_required_by_realm: 'Two-step verification is required here, so it cannot be turned off.',
  realm_status_requires_global_admin:
    'Only an admin of the master realm can enable or disable a realm.',
}
