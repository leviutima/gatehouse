import { describe, expect, it } from 'vitest'
import { consoleOidcConfig, isConsoleClient } from './console-oidc-config.ts'

describe('consoleOidcConfig', () => {
  it('points at the master realm and returns to the console origin', () => {
    expect(
      consoleOidcConfig('https://id.example.com/', 'https://console.example.com'),
    ).toEqual({
      issuer: 'https://id.example.com/realms/master',
      clientId: 'admin-console',
      scope: 'openid profile email',
      redirectUri: 'https://console.example.com/callback',
      postLogoutRedirectUri: 'https://console.example.com/',
    })
  })
})

describe('isConsoleClient', () => {
  it('recognises the client the console signs in through', () => {
    expect(isConsoleClient('master', 'admin-console')).toBe(true)
  })

  it.each([
    ['shop', 'admin-console'],
    ['master', 'billing'],
    ['master', 'Admin-Console'],
  ])('does not mistake %s / %s for it', (realm, clientId) => {
    expect(isConsoleClient(realm, clientId)).toBe(false)
  })
})
