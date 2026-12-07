import { describe, expect, it } from 'vitest'
import { isAdminRealm, realmMonogram } from './realm-identity.ts'

describe('isAdminRealm', () => {
  it('marks only the master realm as the admin realm', () => {
    expect(isAdminRealm('master')).toBe(true)
    expect(isAdminRealm('Master')).toBe(false)
    expect(isAdminRealm('acme')).toBe(false)
  })
})

describe('realmMonogram', () => {
  it('prefers the display name', () => {
    expect(realmMonogram({ name: 'acme', displayName: 'Bolt Corp' })).toBe('B')
  })

  it('falls back to the realm name when the display name is blank', () => {
    expect(realmMonogram({ name: 'acme', displayName: '   ' })).toBe('A')
  })

  it('keeps multi-byte characters whole', () => {
    expect(realmMonogram({ name: 'émpresa', displayName: '' })).toBe('É')
  })

  it('returns a placeholder when nothing is available', () => {
    expect(realmMonogram({ name: '', displayName: '' })).toBe('?')
  })
})
