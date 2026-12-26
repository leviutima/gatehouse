import { describe, expect, it } from 'vitest'
import type { Account } from '@/entities/account'
import { securityChecks } from './security-checks.ts'

const account: Account = {
  realmDisplayName: 'Shop',
  username: 'ana',
  name: null,
  email: 'ana@shop.example',
  emailVerified: false,
  canChangeEmail: true,
  otpConfigured: false,
  otpRequired: false,
  recoveryCodesLeft: 0,
  passwordMinLength: 8,
  createdAt: '2026-12-25T23:10:14.378Z',
}

describe('securityChecks', () => {
  it('asks for two-step verification before recovery codes', () => {
    expect(securityChecks(account)).toEqual([
      { id: 'mfa', done: false },
      { id: 'email', done: false },
    ])
  })

  it.each([
    [2, false],
    [3, true],
  ])('with %i recovery codes left the codes are done: %s', (recoveryCodesLeft, done) => {
    expect(
      securityChecks({ ...account, otpConfigured: true, emailVerified: true, recoveryCodesLeft }),
    ).toEqual([
      { id: 'mfa', done: true },
      { id: 'codes', done },
      { id: 'email', done: true },
    ])
  })
})
