import type { Messages } from '../../resources/resources.ts'

export const shell: Messages['shell'] = {
  nav: {
    realms: 'Realms',
    newRealm: 'New realm',
    roles: 'Roles',
    clients: 'Clients',
    newClient: 'New client',
    users: 'Users',
    newUser: 'New user',
    user: 'User',
    settings: 'Settings',
    keys: 'Keys',
    allRealms: 'All realms',
    realmNav: 'Realm',
    breadcrumb: 'Breadcrumb',
  },
  openMenu: 'Open the menu',
  closeMenu: 'Close the menu',
  issuer: 'Issuer',
  copyIssuer: 'Copy the issuer URL',
  realm: 'Realm',
  chooseRealm: 'Choose a realm…',
  signOut: 'Sign out',
  language: 'Language',
  splash: {
    tagline: 'Identity and access for every realm',
    signingIn: 'Signing you in…',
    failedTitle: 'Could not sign in',
    failedBody: 'The session could not be started. Your account and data are unchanged.',
    unknownError: 'Unknown error',
  },
  notFound: {
    title: 'Page not found',
    body: 'The address does not exist or was mistyped.',
    back: 'Back to realms',
  },
}
