import { DpopKey } from '@/shared/lib/dpop'
import {
  authorizationCode,
  authorizationUrl,
  exchangeCode,
  fetchProviderMetadata,
  logoutUrl,
  OidcError,
  randomToken,
  refreshTokens,
  s256Challenge,
  saveLoginTransaction,
  takeLoginTransaction,
  verifiedIdTokenClaims,
} from '@/shared/lib/oidc'
import type {
  OidcConfig,
  ProviderMetadata,
  TokenSet,
  TransactionStorage,
} from '@/shared/lib/oidc'

const PATH_BASE = 'http://console.invalid'
const EXPIRY_MARGIN_MS = 30_000

export interface AuthBrowser {
  storage: TransactionStorage
  now(): number
  location(): { pathname: string; search: string; hash: string }
  navigate(url: string): void
  replacePath(path: string): void
}

export interface SessionUser {
  username: string
}

export type SessionStart =
  | { kind: 'redirecting' }
  | { kind: 'signed_in'; user: SessionUser }

export class SessionExpiredError extends Error {
  constructor() {
    super('The session has expired')
    this.name = 'SessionExpiredError'
  }
}

export class AuthSession {
  private readonly config: OidcConfig
  private readonly browser: AuthBrowser
  private readonly callbackPath: string
  private readonly startPath: string
  private metadata: Promise<ProviderMetadata> | null = null
  private started: Promise<SessionStart> | null = null
  private refreshing: Promise<string> | null = null
  private dpop: DpopKey | null = null
  private accessToken: string | null = null
  private accessTokenBound = false
  private accessTokenExpiresAt = 0
  private idToken: string | null = null
  private refreshToken: string | null = null

  constructor(config: OidcConfig, browser: AuthBrowser) {
    this.config = config
    this.browser = browser
    this.callbackPath = new URL(config.redirectUri).pathname
    this.startPath = new URL(config.postLogoutRedirectUri).pathname
  }

  start(): Promise<SessionStart> {
    this.started ??= this.begin()
    return this.started
  }

  async validAccessToken(): Promise<string> {
    if (
      this.accessToken &&
      this.browser.now() < this.accessTokenExpiresAt - EXPIRY_MARGIN_MS
    ) {
      return this.accessToken
    }
    return this.renewAccessToken()
  }

  boundKey(): DpopKey | null {
    return this.accessTokenBound ? this.dpop : null
  }

  renewAccessToken(): Promise<string> {
    this.refreshing ??= this.refresh().finally(() => {
      this.refreshing = null
    })
    return this.refreshing
  }

  async redirectToLogin(): Promise<void> {
    const { pathname, search, hash } = this.browser.location()
    const transaction = {
      state: randomToken(),
      nonce: randomToken(),
      codeVerifier: randomToken(),
      returnTo: this.safeReturnPath(`${pathname}${search}${hash}`),
    }
    const [metadata, challenge] = await Promise.all([
      this.providerMetadata(),
      s256Challenge(transaction.codeVerifier),
    ])
    saveLoginTransaction(this.browser.storage, transaction)
    this.browser.navigate(
      authorizationUrl(metadata, this.config, transaction, challenge),
    )
  }

  async logout(): Promise<void> {
    if (!this.idToken) {
      return this.redirectToLogin()
    }
    const metadata = await this.providerMetadata()
    this.browser.navigate(logoutUrl(metadata, this.config, this.idToken))
  }

  private async begin(): Promise<SessionStart> {
    const { pathname, search } = this.browser.location()
    if (pathname === this.callbackPath) {
      return this.completeLogin(new URLSearchParams(search))
    }
    await this.redirectToLogin()
    return { kind: 'redirecting' }
  }

  private async completeLogin(params: URLSearchParams): Promise<SessionStart> {
    const transaction = takeLoginTransaction(this.browser.storage)
    this.browser.replacePath(this.startPath)
    if (!transaction) {
      throw new OidcError(
        'state_mismatch',
        'This sign-in response does not match a sign-in started here',
      )
    }
    const code = authorizationCode(params, this.config, transaction)
    const [metadata, dpop] = await Promise.all([
      this.providerMetadata(),
      DpopKey.generate(),
    ])
    this.dpop = dpop
    const tokens = await exchangeCode(
      metadata,
      this.config,
      code,
      transaction.codeVerifier,
      dpop,
    )
    const claims = verifiedIdTokenClaims(
      tokens.idToken,
      this.config,
      transaction.nonce,
    )
    this.store(tokens)
    this.browser.replacePath(this.safeReturnPath(transaction.returnTo))
    return {
      kind: 'signed_in',
      user: { username: claims.preferred_username ?? claims.email ?? claims.sub },
    }
  }

  private safeReturnPath(path: string): string {
    try {
      const url = new URL(path, PATH_BASE)
      if (
        url.origin !== PATH_BASE ||
        url.pathname === this.callbackPath ||
        !url.pathname.startsWith(this.startPath)
      ) {
        return this.startPath
      }
      return `${url.pathname}${url.search}${url.hash}`
    } catch {
      return this.startPath
    }
  }

  private async refresh(): Promise<string> {
    if (!this.refreshToken || !this.dpop) {
      throw new SessionExpiredError()
    }
    const metadata = await this.providerMetadata()
    try {
      const tokens = await refreshTokens(
        metadata,
        this.config,
        this.refreshToken,
        this.dpop,
      )
      this.store(tokens)
      return tokens.accessToken
    } catch (error) {
      if (error instanceof OidcError && error.code === 'invalid_grant') {
        this.refreshToken = null
        this.accessToken = null
        throw new SessionExpiredError()
      }
      throw error
    }
  }

  private store(tokens: TokenSet): void {
    this.accessToken = tokens.accessToken
    this.accessTokenBound = tokens.tokenType === 'DPoP'
    this.accessTokenExpiresAt =
      this.browser.now() + tokens.expiresInSeconds * 1000
    this.idToken = tokens.idToken ?? this.idToken
    this.refreshToken = tokens.refreshToken ?? this.refreshToken
  }

  private providerMetadata(): Promise<ProviderMetadata> {
    this.metadata ??= fetchProviderMetadata(this.config).catch((error) => {
      this.metadata = null
      throw error
    })
    return this.metadata
  }
}
