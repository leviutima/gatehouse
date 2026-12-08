import type { Messages } from '../../resources/resources.ts'

export const apiErrors: Messages['apiErrors'] = {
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
  last_realm_admin: 'This change would leave the realm without an enabled admin.',
  realm_status_requires_global_admin:
    'Only an admin of the master realm can enable or disable a realm.',
}
