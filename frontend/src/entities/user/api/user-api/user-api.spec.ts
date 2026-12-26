import { ZodError } from 'zod'
import { describe, expect, it } from 'vitest'
import { adminHttp } from '@/shared/api'
import { fakeAdapter } from '@/shared/api/testing/fake-adapter.ts'
import type { FakeResponse } from '@/shared/api/testing/fake-adapter.ts'
import {
  anonymizeUser,
  createUser,
  deleteUser,
  getUser,
  listUsers,
  setUserPassword,
  unlockUser,
  resetUserOtp,
  updateUser,
} from './user-api.ts'

const ana = {
  id: 'u1',
  username: 'ana',
  email: 'ana@shop.example',
  emailVerified: false,
  enabled: true,
  loginFailures: 0,
  lockedUntil: null,
  otpConfigured: false,
  name: null,
  anonymizedAt: null,
}

let lastBody: unknown

function answer(response: FakeResponse) {
  const requests: string[] = []
  adminHttp.defaults.adapter = fakeAdapter((config) => {
    const query = new URLSearchParams(config.params as Record<string, string>)
    requests.push(
      `${config.method?.toUpperCase()} ${config.url}${query.size ? `?${query}` : ''}`,
    )
    lastBody = config.data
    return response
  })
  return requests
}

describe('listUsers', () => {
  it('reads a page of users and the total, keeping only what it uses', async () => {
    const requests = answer({
      status: 200,
      data: [{ ...ana, createdAt: '2026-11-16T00:00:00.000Z' }],
      headers: { 'X-Total-Count': '51' },
    })

    await expect(listUsers('shop', { offset: 50, limit: 50 })).resolves.toEqual({
      users: [ana],
      total: 51,
    })
    expect(requests).toEqual(['GET /admin/realms/shop/users?offset=50&limit=50'])
  })

  it('sends the search to the server', async () => {
    const requests = answer({ status: 200, data: [], headers: { 'X-Total-Count': '0' } })

    await listUsers('shop', { offset: 0, limit: 50, search: 'ana' })

    expect(requests).toEqual(['GET /admin/realms/shop/users?offset=0&limit=50&search=ana'])
  })

  it('reads when a locked user is locked until', async () => {
    const locked = { ...ana, loginFailures: 5, lockedUntil: '2026-12-07T14:32:00.000Z' }
    answer({ status: 200, data: [locked], headers: { 'X-Total-Count': '1' } })

    await expect(listUsers('shop', { offset: 0, limit: 50 })).resolves.toEqual({
      users: [locked],
      total: 1,
    })
  })

  it('rejects a page without the total', async () => {
    answer({ status: 200, data: [ana] })

    await expect(listUsers('shop', { offset: 0, limit: 50 })).rejects.toBeInstanceOf(ZodError)
  })

  it('rejects a user without an email', async () => {
    answer({ status: 200, data: [{ ...ana, email: undefined }], headers: { 'X-Total-Count': '1' } })

    await expect(listUsers('shop', { offset: 0, limit: 50 })).rejects.toBeInstanceOf(ZodError)
  })
})

describe('one user', () => {
  it('reads, creates and updates a user', async () => {
    const requests = answer({ status: 200, data: ana })

    await expect(getUser('shop', 'u1')).resolves.toEqual(ana)
    await createUser('shop', {
      username: 'ana',
      email: 'ana@shop.example',
      password: 'a-long-enough-password',
    })
    await updateUser('shop', 'u1', { enabled: false })

    expect(requests).toEqual([
      'GET /admin/realms/shop/users/u1',
      'POST /admin/realms/shop/users',
      'PATCH /admin/realms/shop/users/u1',
    ])
    expect(JSON.parse(lastBody as string)).toEqual({ enabled: false })
  })

  it('sets a new password', async () => {
    const requests = answer({ status: 204 })

    await setUserPassword('shop', 'u1', 'another-long-password')

    expect(requests).toEqual(['PUT /admin/realms/shop/users/u1/password'])
    expect(JSON.parse(lastBody as string)).toEqual({
      password: 'another-long-password',
    })
  })

  it('unlocks a locked out user', async () => {
    const requests = answer({ status: 204 })

    await unlockUser('shop', 'u1')

    expect(requests).toEqual(['DELETE /admin/realms/shop/users/u1/lockout'])
  })

  it("removes a user's authenticator", async () => {
    const requests = answer({ status: 204 })

    await resetUserOtp('shop', 'u1')

    expect(requests).toEqual(['DELETE /admin/realms/shop/users/u1/otp'])
  })
})

describe('removing a user', () => {
  it('anonymizes the user and reads back what is left', async () => {
    const anonymized = {
      ...ana,
      username: 'anonymized-u1',
      email: 'u1@anonymized.invalid',
      enabled: false,
      anonymizedAt: '2026-12-11T10:00:00.000Z',
    }
    const requests = answer({ status: 200, data: anonymized })

    await expect(anonymizeUser('shop', 'u1')).resolves.toEqual(anonymized)
    expect(requests).toEqual(['POST /admin/realms/shop/users/u1/anonymize'])
  })

  it('deletes the user', async () => {
    const requests = answer({ status: 204 })

    await deleteUser('shop', 'u1')

    expect(requests).toEqual(['DELETE /admin/realms/shop/users/u1'])
  })
})
