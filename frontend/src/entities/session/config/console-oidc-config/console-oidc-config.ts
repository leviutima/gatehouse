import type { OidcConfig } from '@/shared/lib/oidc'

const MASTER_REALM = 'master'
const CONSOLE_CLIENT_ID = 'admin-console'
const CONSOLE_SCOPE = 'openid profile email'

export function consoleOidcConfig(
  gatehouseUrl: string,
  consoleOrigin: string,
): OidcConfig {
  return {
    issuer: `${gatehouseUrl.replace(/\/+$/, '')}/realms/${MASTER_REALM}`,
    clientId: CONSOLE_CLIENT_ID,
    scope: CONSOLE_SCOPE,
    redirectUri: `${consoleOrigin}/callback`,
    postLogoutRedirectUri: `${consoleOrigin}/`,
  }
}

export function isConsoleClient(realm: string, clientId: string): boolean {
  return realm === MASTER_REALM && clientId === CONSOLE_CLIENT_ID
}
