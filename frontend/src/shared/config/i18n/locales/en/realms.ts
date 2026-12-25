import type { Messages } from '../../resources/resources.ts'

export const realms: Messages['realms'] = {
  home: {
    welcome: 'Welcome back, {{username}}',
    description:
      'Choose a realm to manage its users, clients and roles. Each realm has its own signing keys, and tokens from one realm are never accepted by another.',
  },
  picker: {
    loading: 'Loading realms…',
    forbidden:
      'This account is not an administrator of the master realm, so it cannot list realms.',
    loadFailed: 'The realms could not be loaded.',
    emptyTitle: 'No realms yet',
    emptyBody: 'Create a realm to start adding users, clients and roles.',
    create: 'Create realm',
    createHint: 'Its own users, clients and keys',
    filterLabel: 'Filter realms',
    filterPlaceholder: 'Filter by name or display name',
    count_zero: 'No realms',
    count_one: '{{count, number}} realm',
    count_other: '{{count, number}} realms',
    noMatchTitle: 'No realms match this filter',
    noMatchBody: 'Check the spelling or clear the filter to see every realm.',
    listLabel: 'Realms',
    admin: 'Admin',
    adminRealm: ', admin realm',
    noDisplayName: 'No display name',
  },
  guard: {
    loading: 'Loading realm…',
    notFound: 'There is no realm called {{realm}}.',
    loadFailed: 'The realm could not be loaded.',
    disabledTitle: 'This realm is disabled',
    disabledBody:
      'Its users cannot sign in and its tokens are rejected. Enable it in <badge>Settings</badge>.',
  },
  create: {
    title: 'New realm',
    realmTitle: 'Realm',
    realmDescription: 'The name goes in every URL of the realm, including its issuer.',
    name: 'Name',
    nameHint: 'Lowercase letters, digits and hyphens. Cannot change later.',
    displayName: 'Display name',
    loginIdentifier: 'Users sign in with',
    loginIdentifierHint: 'Cannot change later.',
    adminTitle: 'First admin',
    adminDescription:
      'Someone who can manage this realm without an admin of master. You can add one later too.',
    withAdmin: 'Create the first admin of the realm',
    adminUsername: 'Admin username',
    adminEmail: 'Admin email',
    adminPassword: 'Admin password',
    submit: 'Create realm',
    failed: 'The realm could not be created.',
  },
  loginIdentifiers: {
    USERNAME_OR_EMAIL: 'Username or email',
    USERNAME: 'Username',
    EMAIL: 'Email',
  },
  delete: {
    title: 'Danger zone',
    description: 'Actions that cannot be undone.',
    body: 'Deletes the realm and everything in it: users, clients, roles, keys and sessions. The apps that trust this realm stop working at once.',
    typeName: 'Type {{realm}} to confirm',
    action: 'Delete realm',
    failed: 'The realm could not be deleted.',
    master: 'The master realm holds the Gatehouse admins and cannot be deleted.',
  },
  accountPage: {
    title: 'Account page',
    description: 'Where each user of the realm manages their own email, password, MFA and sessions.',
    copy: 'Copy the address of the account page',
    hint: 'Send this address to the users. To turn the page off in this realm, disable the account-console client.',
  },
  settings: {
    title: 'Settings',
    description: {
      USERNAME_OR_EMAIL:
        'Users of this realm sign in with their username or email. This was set when the realm was created and cannot change.',
      USERNAME:
        'Users of this realm sign in with their username. This was set when the realm was created and cannot change.',
      EMAIL:
        'Users of this realm sign in with their email. This was set when the realm was created and cannot change.',
    },
    generalTitle: 'General',
    generalDescription: 'The name people see for this realm, and whether it accepts sign-ins.',
    displayName: 'Display name',
    enabled: 'Enabled',
    enabledHelp: 'A disabled realm rejects sign-ins and its tokens stop working.',
    passwordsTitle: 'Passwords',
    passwordsDescription:
      'The rule for passwords set from now on. Existing passwords keep working.',
    passwordMinLength: 'Minimum length',
    passwordMinLengthHint: 'Never below 8.',
    bruteForceTitle: 'Brute force protection',
    bruteForceDescription:
      'Locks a user for a while after too many wrong passwords in a row. A locked user sees the usual wrong-password message, so the lock never reveals which accounts exist. Unlock them from their user page.',
    bruteForceEnabled: 'Enabled',
    bruteForceHelp:
      'Turning it off lets anyone keep guessing passwords, and users locked right now can sign in again at once.',
    maxLoginFailures: 'Max login failures',
    maxLoginFailuresHint: 'Wrong passwords in a row before the lock. From {{min}} to {{max}}.',
    lockoutDuration: 'Lockout duration',
    lockoutDurationHint: 'In minutes, from {{min}} to {{max}} (24 h).',
    keysTitle: 'Key rotation',
    keysDescription:
      'The realm switches the key that signs its tokens from time to time. The switch happens on its own, the next time a token is signed, and signs no one out: the old key keeps verifying the tokens it issued.',
    keyRotationEnabled: 'Rotate automatically',
    keyRotationHelp: 'Off, the key only changes when you rotate it on the Keys page.',
    keyRotationDays: 'Rotate every',
    keyRotationDaysHint: 'In days, from {{min}} to {{max}}.',
    mfaTitle: 'Two-step verification',
    mfaDescription:
      'Besides the password, sign-in asks for a 6-digit code from an authenticator app. Users who already set up an app always need the code, whether this is on or not.',
    otpRequired: 'Require for everyone',
    otpRequiredHelp:
      'Users without an authenticator app set one up at their next sign-in, right after the password. Open sessions last until they expire.',
    emailVerificationTitle: 'Email verification',
    emailVerificationDescription:
      'Confirms that the email belongs to the user before their first access. Gatehouse sends a link that works for 24 hours.',
    emailVerificationRequired: 'Require a verified email',
    emailVerificationRequiredHelp:
      'Users without a verified email get the link when they try to sign in. Open sessions last until they expire.',
    tokensTitle: 'Tokens and sessions',
    tokensDescription:
      'Durations in seconds. Shorter is safer; longer asks users to sign in less often.',
    accessTokenLifespan: 'Access token lifespan',
    accessTokenLifespanHint:
      'How long an access token stays valid. Short keeps removed roles from lingering.',
    sessionIdleTimeout: 'Session idle timeout',
    sessionIdleTimeoutHint: 'A sign-in session ends after this long without use.',
    sessionMaxLifespan: 'Session max lifespan',
    sessionMaxLifespanHint: 'A sign-in session ends after this long, used or not.',
    failed: 'The settings could not be saved.',
  },
}
