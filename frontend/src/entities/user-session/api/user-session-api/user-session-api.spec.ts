import { ZodError } from 'zod'
import { describe, expect, it } from 'vitest'
import { adminHttp } from '@/shared/api'
import { fakeAdapter } from '@/shared/api/testing/fake-adapter.ts'
import type { FakeResponse } from '@/shared/api/testing/fake-adapter.ts'
import { endAllUserSessions, endUserSession, listUserSessions } from './user-session-api.ts'

const laptop = {
  id: 's1',
  startedAt: '2026-12-10T09:00:00.000Z',
  lastSeenAt: '2026-12-10T09:30:00.000Z',
  expiresAt: '2026-12-10T19:00:00.000Z',
  amr: ['pwd', 'otp'],
  ipAddress: '203.0.113.7',
  userAgent: 'Mozilla/5.0',
  clients: ['admin-console'],
  current: true,
}

function answer(response: FakeResponse) {
  const requests: string[] = []
  adminHttp.defaults.adapter = fakeAdapter((config) => {
    requests.push(`${config.method?.toUpperCase()} ${config.url}`)
    return response
  })
  return requests
}

describe('user session API', () => {
  it('lists the sessions of a user', async () => {
    const requests = answer({ status: 200, data: [laptop] })

    await expect(listUserSessions('shop', 'u1')).resolves.toEqual([laptop])
    expect(requests).toEqual(['GET /admin/realms/shop/users/u1/sessions'])
  })

  it('rejects a session missing what the console shows', async () => {
    answer({ status: 200, data: [{ ...laptop, clients: undefined }] })

    await expect(listUserSessions('shop', 'u1')).rejects.toBeInstanceOf(ZodError)
  })

  it('ends one session', async () => {
    const requests = answer({ status: 204 })

    await endUserSession('shop', 'u1', 's1')

    expect(requests).toEqual(['DELETE /admin/realms/shop/users/u1/sessions/s1'])
  })

  it('ends every session', async () => {
    const requests = answer({ status: 204 })

    await endAllUserSessions('shop', 'u1')

    expect(requests).toEqual(['DELETE /admin/realms/shop/users/u1/sessions'])
  })
})
