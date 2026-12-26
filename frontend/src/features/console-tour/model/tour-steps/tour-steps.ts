export const TOUR_REALM = 'master'

const REALM_PATH = `/realms/${TOUR_REALM}`

interface TourPlace {
  userId?: string
}

interface TourStepShape {
  id: string
  target?: string
  path?(place: TourPlace): string
}

const userPath = ({ userId }: TourPlace) =>
  userId ? `${REALM_PATH}/users/${userId}` : `${REALM_PATH}/users`

export const tourSteps = [
  { id: 'welcome' },
  { id: 'realms', target: 'realm-list', path: () => '/realms' },
  { id: 'createRealm', target: 'create-realm', path: () => '/realms' },
  { id: 'realmSwitcher', target: 'realm-switcher', path: () => `${REALM_PATH}/clients` },
  { id: 'clients', target: 'new-client', path: () => `${REALM_PATH}/clients` },
  { id: 'clientType', target: 'client-identity', path: () => `${REALM_PATH}/clients/new` },
  { id: 'clientGrants', target: 'client-grants', path: () => `${REALM_PATH}/clients/new` },
  { id: 'clientUrls', target: 'client-urls', path: () => `${REALM_PATH}/clients/new` },
  { id: 'issuer', target: 'issuer', path: () => `${REALM_PATH}/clients` },
  { id: 'users', target: 'new-user', path: () => `${REALM_PATH}/users` },
  { id: 'userStatus', target: 'user-status', path: userPath },
  { id: 'userPassword', target: 'user-password', path: userPath },
  { id: 'userRoles', target: 'user-roles', path: userPath },
  { id: 'roles', target: 'create-role', path: () => `${REALM_PATH}/roles` },
  { id: 'keys', target: 'rotate-key', path: () => `${REALM_PATH}/keys` },
  { id: 'audit', target: 'audit-events', path: () => `${REALM_PATH}/audit` },
  { id: 'lockout', target: 'realm-lockout', path: () => `${REALM_PATH}/settings` },
  { id: 'mfa', target: 'realm-mfa', path: () => `${REALM_PATH}/settings` },
  { id: 'profile', target: 'profile', path: () => '/realms' },
  { id: 'again', target: 'tour-button', path: () => '/realms' },
  { id: 'finish', path: () => '/realms' },
] as const satisfies readonly TourStepShape[]

export type TourStepId = (typeof tourSteps)[number]['id']

export interface TourStep extends TourStepShape {
  id: TourStepId
}
