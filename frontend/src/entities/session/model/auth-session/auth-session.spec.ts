import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { FakeResponse } from '@/shared/api/testing/fake-adapter.ts'
import { readProof } from '@/shared/lib/dpop/testing/read-proof.ts'
import { saveLoginTransaction } from '@/shared/lib/oidc'
import { fakeJwt, providerMetadata } from '@/shared/lib/oidc/testing/fixtures.ts'
import { memoryStorage } from '@/shared/lib/oidc/testing/memory-storage.ts'
import { stubOidcHttp } from '@/shared/lib/oidc/testing/stub-oidc-http.ts'
import { AuthSession, SessionExpiredError } from './auth-session.ts'
import type { AuthBrowser } from './auth-session.ts'
import { accountOidcConfig } from '../../config/account-oidc-config/account-oidc-config.ts'
import { consoleOidcConfig } from '../../config/console-oidc-config/console-oidc-config.ts'

const config = consoleOidcConfig('http://id.test', 'http://console.test')
const transaction = { state: 'state-1', nonce: 'nonce-1', codeVerifier: 'v-1' }
const idToken = fakeJwt({
  iss: config.issuer,
  aud: 'admin-console',
  sub: 'user-1',
  nonce: 'nonce-1',
  preferred_username: 'admin',
})
const callbackSearch = new URLSearchParams({
  code: 'code-1',
  state: 'state-1',
  iss: config.issuer,
}).toString()

function fakeBrowser(pathname: string, search = '', hash = '') {
  let now = 1_000_000
  return {
    storage: memoryStorage(),
    now: () => now,
    advance: (ms: number) => {
      now += ms
    },
    location: () => ({ pathname, search, hash }),
    navigate: vi.fn<AuthBrowser['navigate']>(),
    replacePath: vi.fn<AuthBrowser['replacePath']>(),
  }
}

function tokenResponse(name: string): FakeResponse {
  return {
    status: 200,
    data: {
      access_token: `access-${name}`,
      refresh_token: `refresh-${name}`,
      token_type: 'DPoP',
      expires_in: 300,
    },
  }
}

const loginTokens: FakeResponse = {
  status: 200,
  data: {
    access_token: 'access-1',
    refresh_token: 'refresh-1',
    id_token: idToken,
    token_type: 'DPoP',
    expires_in: 300,
  },
}

describe('AuthSession', () => {
  const tokenEndpoint =
    vi.fn<(body: URLSearchParams, proof: string) => Promise<FakeResponse>>()

  beforeEach(() => {
    tokenEndpoint.mockReset()
    stubOidcHttp((request) =>
      request.url === providerMetadata.token_endpoint
        ? tokenEndpoint(
            new URLSearchParams(request.data as string),
            request.headers.get('DPoP') as string,
          )
        : { status: 200, data: providerMetadata },
    )
  })

  async function signedInSession() {
    const browser = fakeBrowser('/callback', callbackSearch)
    saveLoginTransaction(browser.storage, transaction)
    tokenEndpoint.mockResolvedValueOnce(loginTokens)
    const session = new AuthSession(config, browser)
    await session.start()
    return { browser, session }
  }

  it('redirects to the login with a saved transaction when opened fresh', async () => {
    const browser = fakeBrowser('/')

    const result = await new AuthSession(config, browser).start()

    expect(result).toEqual({ kind: 'redirecting' })
    const url = new URL(browser.navigate.mock.calls[0][0])
    expect(url.pathname).toBe('/realms/master/protocol/openid-connect/auth')
    expect(url.searchParams.get('code_challenge')).toMatch(/^[\w-]{43}$/)
    expect(browser.storage.getItem('gatehouse.login-transaction')).toContain(
      url.searchParams.get('state'),
    )
  })

  it('exchanges the callback code once even if started twice', async () => {
    const browser = fakeBrowser('/callback', callbackSearch)
    saveLoginTransaction(browser.storage, transaction)
    tokenEndpoint.mockResolvedValueOnce(loginTokens)
    const session = new AuthSession(config, browser)

    const [first, second] = await Promise.all([session.start(), session.start()])

    expect(first).toEqual({ kind: 'signed_in', user: { username: 'admin' } })
    expect(second).toBe(first)
    expect(tokenEndpoint).toHaveBeenCalledOnce()
  })

  it('removes the code from the address bar', async () => {
    const { browser } = await signedInSession()

    expect(browser.replacePath).toHaveBeenCalledWith('/')
  })

  it('remembers the page where the sign-in started', async () => {
    const browser = fakeBrowser('/realms/acme/users', '?page=2', '#top')

    await new AuthSession(config, browser).start()

    expect(
      JSON.parse(browser.storage.getItem('gatehouse.login-transaction') ?? ''),
    ).toMatchObject({ returnTo: '/realms/acme/users?page=2#top' })
  })

  it('returns to the page where the sign-in started', async () => {
    const browser = fakeBrowser('/callback', callbackSearch)
    saveLoginTransaction(browser.storage, {
      ...transaction,
      returnTo: '/realms/acme/users?page=2',
    })
    tokenEndpoint.mockResolvedValueOnce(loginTokens)

    await new AuthSession(config, browser).start()

    expect(browser.replacePath).toHaveBeenLastCalledWith(
      '/realms/acme/users?page=2',
    )
  })

  it.each([
    '//evil.test/realms',
    '/\\evil.test/realms',
    'https://evil.test/realms',
    'javascript:alert(1)',
    '/callback?code=code-2',
  ])('returns to the start page instead of %s', async (returnTo) => {
    const browser = fakeBrowser('/callback', callbackSearch)
    saveLoginTransaction(browser.storage, { ...transaction, returnTo })
    tokenEndpoint.mockResolvedValueOnce(loginTokens)

    await new AuthSession(config, browser).start()

    expect(browser.replacePath).toHaveBeenLastCalledWith('/')
  })

  it.each([
    ['/account/shop', '/account/shop'],
    ['/realms/shop', '/account/shop'],
  ])('completes the sign-in of the account page started at %s', async (returnTo, landing) => {
    const account = accountOidcConfig('http://id.test', 'http://console.test', 'shop')
    const search = new URLSearchParams({ code: 'code-1', state: 'state-1', iss: account.issuer })
    const browser = fakeBrowser('/account/shop/callback', search.toString())
    saveLoginTransaction(browser.storage, { ...transaction, returnTo })
    const idToken = fakeJwt({
      iss: account.issuer,
      aud: 'account-console',
      sub: 'user-1',
      nonce: 'nonce-1',
      preferred_username: 'ana',
    })
    stubOidcHttp((request) => ({
      status: 200,
      data:
        request.url === providerMetadata.token_endpoint
          ? { ...(loginTokens.data as object), id_token: idToken }
          : { ...providerMetadata, issuer: account.issuer },
    }))

    await expect(new AuthSession(account, browser).start()).resolves.toEqual({
      kind: 'signed_in',
      user: { username: 'ana' },
    })
    expect(browser.replacePath).toHaveBeenLastCalledWith(landing)
  })

  it('refuses a callback whose state it did not start', async () => {
    const browser = fakeBrowser('/callback', callbackSearch)

    await expect(new AuthSession(config, browser).start()).rejects.toMatchObject(
      { code: 'state_mismatch' },
    )
    expect(tokenEndpoint).not.toHaveBeenCalled()
    expect(browser.replacePath).toHaveBeenCalledExactlyOnceWith('/')
  })

  it('reuses the access token while it is valid', async () => {
    const { session } = await signedInSession()

    await expect(session.validAccessToken()).resolves.toBe('access-1')
    expect(tokenEndpoint).toHaveBeenCalledOnce()
  })

  it('refreshes near expiry and rotates the refresh token', async () => {
    const { browser, session } = await signedInSession()
    tokenEndpoint.mockResolvedValueOnce(tokenResponse('2'))
    tokenEndpoint.mockResolvedValueOnce(tokenResponse('3'))

    browser.advance(280_000)
    await expect(session.validAccessToken()).resolves.toBe('access-2')
    browser.advance(280_000)
    await expect(session.validAccessToken()).resolves.toBe('access-3')

    expect(tokenEndpoint.mock.calls[2][0].get('refresh_token')).toBe(
      'refresh-2',
    )
  })

  it('shares one refresh between concurrent callers', async () => {
    const { browser, session } = await signedInSession()
    tokenEndpoint.mockResolvedValueOnce(tokenResponse('2'))
    browser.advance(280_000)

    const tokens = await Promise.all([
      session.validAccessToken(),
      session.validAccessToken(),
      session.renewAccessToken(),
    ])

    expect(tokens).toEqual(['access-2', 'access-2', 'access-2'])
    expect(tokenEndpoint).toHaveBeenCalledTimes(2)
  })

  it('reports an expired session when the refresh token is refused', async () => {
    const { browser, session } = await signedInSession()
    tokenEndpoint.mockResolvedValueOnce({
      status: 400,
      data: { error: 'invalid_grant' },
    })
    browser.advance(280_000)

    await expect(session.validAccessToken()).rejects.toBeInstanceOf(
      SessionExpiredError,
    )
    await expect(session.validAccessToken()).rejects.toBeInstanceOf(
      SessionExpiredError,
    )
    expect(tokenEndpoint).toHaveBeenCalledTimes(2)
  })

  it('keeps the session through a network failure', async () => {
    const { browser, session } = await signedInSession()
    tokenEndpoint.mockRejectedValueOnce(new TypeError('Failed to fetch'))
    tokenEndpoint.mockResolvedValueOnce(tokenResponse('2'))
    browser.advance(280_000)

    await expect(session.validAccessToken()).rejects.toBeInstanceOf(TypeError)
    await expect(session.validAccessToken()).resolves.toBe('access-2')
  })

  it('binds the session to a key it creates at the callback', async () => {
    const { session } = await signedInSession()

    const key = session.boundKey()
    const proof = await readProof(tokenEndpoint.mock.calls[0][1])
    expect(key).not.toBeNull()
    expect(proof.header.jwk).toEqual(key?.publicJwk)
  })

  it('refreshes with a proof of the same key', async () => {
    const { browser, session } = await signedInSession()
    const key = session.boundKey()
    tokenEndpoint.mockResolvedValueOnce(tokenResponse('2'))
    browser.advance(280_000)

    await session.validAccessToken()

    const proof = await readProof(tokenEndpoint.mock.calls[1][1])
    expect(proof.header.jwk).toEqual(key?.publicJwk)
    expect(session.boundKey()).toBe(key)
  })

  it('has no key to prove while the token is a bearer token', async () => {
    const browser = fakeBrowser('/callback', callbackSearch)
    saveLoginTransaction(browser.storage, transaction)
    tokenEndpoint.mockResolvedValueOnce({
      status: 200,
      data: { ...(loginTokens.data as object), token_type: 'Bearer' },
    })
    const session = new AuthSession(config, browser)

    await session.start()

    expect(session.boundKey()).toBeNull()
  })

  it('signs out with the id token kept across refreshes', async () => {
    const { browser, session } = await signedInSession()
    tokenEndpoint.mockResolvedValueOnce(tokenResponse('2'))
    browser.advance(280_000)
    await session.validAccessToken()

    await session.logout()

    const url = new URL(browser.navigate.mock.calls[0][0])
    expect(url.pathname).toBe('/realms/master/protocol/openid-connect/logout')
    expect(url.searchParams.get('id_token_hint')).toBe(idToken)
    expect(url.searchParams.get('post_logout_redirect_uri')).toBe(
      'http://console.test/',
    )
  })
})
