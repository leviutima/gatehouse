import { describe, expect, it } from 'vitest'
import { accountOidcConfig, accountRealmOf, isAccountClient } from './account-oidc-config.ts'

describe('accountRealmOf', () => {
  it.each([
    ['/account/shop', 'shop'],
    ['/account/shop/', 'shop'],
    ['/account/shop/callback', 'shop'],
    ['/account/a%20b', 'a b'],
    ['/account', 'master'],
    ['/account/', 'master'],
    ['/account/%E0%A4%A', 'master'],
  ])('reads the realm of %s', (pathname, realm) => {
    expect(accountRealmOf(pathname)).toBe(realm)
  })

  it.each(['/', '/realms/shop', '/accounts/shop', '/callback'])(
    'leaves %s to the admin console',
    (pathname) => {
      expect(accountRealmOf(pathname)).toBeNull()
    },
  )
})

describe('accountOidcConfig', () => {
  it('signs in to the realm and returns to its account page', () => {
    expect(accountOidcConfig('https://id.example.com/', 'https://console.example.com', 'shop')).toEqual({
      issuer: 'https://id.example.com/realms/shop',
      clientId: 'account-console',
      scope: 'openid profile email',
      redirectUri: 'https://console.example.com/account/shop/callback',
      postLogoutRedirectUri: 'https://console.example.com/account/shop',
    })
  })
})

describe('isAccountClient', () => {
  it('recognises the client the account page signs in through', () => {
    expect(isAccountClient('account-console')).toBe(true)
    expect(isAccountClient('admin-console')).toBe(false)
  })
})
