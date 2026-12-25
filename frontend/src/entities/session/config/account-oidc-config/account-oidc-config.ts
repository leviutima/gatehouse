import type { OidcConfig } from '@/shared/lib/oidc'

const ACCOUNT_CLIENT_ID = 'account-console'
const ACCOUNT_SCOPE = 'openid profile email'
const ACCOUNT_PATH = /^\/account(?:\/([^/]*))?(?:\/|$)/
const DEFAULT_REALM = 'master'

export function accountPath(realm: string): string {
  return `/account/${encodeURIComponent(realm)}`
}

export function accountRealmOf(pathname: string): string | null {
  const match = ACCOUNT_PATH.exec(pathname)
  if (!match) {
    return null
  }
  try {
    return decodeURIComponent(match[1] ?? '') || DEFAULT_REALM
  } catch {
    return DEFAULT_REALM
  }
}

export function accountOidcConfig(
  gatehouseUrl: string,
  consoleOrigin: string,
  realm: string,
): OidcConfig {
  const accountUrl = `${consoleOrigin}${accountPath(realm)}`
  return {
    issuer: `${gatehouseUrl.replace(/\/+$/, '')}/realms/${encodeURIComponent(realm)}`,
    clientId: ACCOUNT_CLIENT_ID,
    scope: ACCOUNT_SCOPE,
    redirectUri: `${accountUrl}/callback`,
    postLogoutRedirectUri: accountUrl,
  }
}

export function isAccountClient(clientId: string): boolean {
  return clientId === ACCOUNT_CLIENT_ID
}
