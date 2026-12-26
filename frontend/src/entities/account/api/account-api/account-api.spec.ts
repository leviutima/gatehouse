import { ZodError } from 'zod'
import { describe, expect, it } from 'vitest'
import { adminHttp } from '@/shared/api'
import { fakeAdapter } from '@/shared/api/testing/fake-adapter.ts'
import type { FakeResponse } from '@/shared/api/testing/fake-adapter.ts'
import {
  changeOwnPassword,
  confirmOtpSetup,
  getAccount,
  removeOwnOtp,
  renewRecoveryCodes,
  requestEmailChange,
  startOtpSetup,
  updateProfile,
} from './account-api.ts'

const ana = {
  realmDisplayName: 'Shop',
  username: 'ana',
  name: null,
  email: 'ana@shop.example',
  emailVerified: true,
  canChangeEmail: true,
  otpConfigured: false,
  otpRequired: false,
  recoveryCodesLeft: 0,
  passwordMinLength: 8,
  createdAt: '2026-12-25T23:10:14.378Z',
}

function answer(response: FakeResponse) {
  const requests: [string, unknown][] = []
  adminHttp.defaults.adapter = fakeAdapter((config) => {
    requests.push([
      `${config.method?.toUpperCase()} ${config.url}`,
      config.data === undefined ? undefined : JSON.parse(config.data as string),
    ])
    return response
  })
  return requests
}

describe('account API', () => {
  it('reads the account of the realm', async () => {
    const requests = answer({ status: 200, data: ana })

    await expect(getAccount('shop')).resolves.toEqual(ana)
    expect(requests).toEqual([['GET /realms/shop/account', undefined]])
  })

  it('rejects an account missing what the page shows', async () => {
    answer({ status: 200, data: { ...ana, otpConfigured: undefined } })

    await expect(getAccount('shop')).rejects.toBeInstanceOf(ZodError)
  })

  it('changes the name and reads the account back', async () => {
    const saved = { ...ana, name: 'Ana Souza' }
    const requests = answer({ status: 200, data: saved })

    await expect(updateProfile('shop', { name: 'Ana Souza' })).resolves.toEqual(saved)
    expect(requests).toEqual([['PATCH /realms/shop/account', { name: 'Ana Souza' }]])
  })

  it('changes the password', async () => {
    const requests = answer({ status: 204 })
    const passwords = { currentPassword: 'old', newPassword: 'new' }

    await changeOwnPassword('shop', passwords)

    expect(requests).toEqual([['PUT /realms/shop/account/password', passwords]])
  })

  it('asks for the email change', async () => {
    const requests = answer({ status: 202 })
    const change = { currentPassword: 'old', newEmail: 'ana@new.example', locale: 'en' }

    await requestEmailChange('shop', change)

    expect(requests).toEqual([['POST /realms/shop/account/email', change]])
  })

  it('starts the authenticator setup', async () => {
    const setup = {
      setupToken: 'token',
      secret: 'ABC',
      otpauthUri: 'otpauth://totp/Shop:ana',
      qrCode: { size: 33, path: 'M4 4h1v1h-1z' },
    }
    const requests = answer({ status: 200, data: setup })

    await expect(startOtpSetup('shop', 'old')).resolves.toEqual(setup)
    expect(requests).toEqual([['POST /realms/shop/account/otp/setup', { currentPassword: 'old' }]])
  })

  it('confirms the setup and reads the recovery codes', async () => {
    const requests = answer({ status: 200, data: { recoveryCodes: ['a', 'b'] } })
    const confirmation = { setupToken: 'token', code: '123456' }

    await expect(confirmOtpSetup('shop', confirmation)).resolves.toEqual(['a', 'b'])
    expect(requests).toEqual([['POST /realms/shop/account/otp/confirm', confirmation]])
  })

  it('replaces the recovery codes', async () => {
    const requests = answer({ status: 200, data: { recoveryCodes: ['c'] } })

    await expect(renewRecoveryCodes('shop', 'old')).resolves.toEqual(['c'])
    expect(requests).toEqual([
      ['POST /realms/shop/account/otp/recovery-codes', { currentPassword: 'old' }],
    ])
  })

  it('removes the authenticator', async () => {
    const requests = answer({ status: 204 })

    await removeOwnOtp('shop', 'old')

    expect(requests).toEqual([['POST /realms/shop/account/otp/remove', { currentPassword: 'old' }]])
  })
})
