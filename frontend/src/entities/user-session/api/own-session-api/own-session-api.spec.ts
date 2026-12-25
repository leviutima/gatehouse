import { describe, expect, it } from 'vitest'
import { adminHttp } from '@/shared/api'
import { fakeAdapter } from '@/shared/api/testing/fake-adapter.ts'
import type { FakeResponse } from '@/shared/api/testing/fake-adapter.ts'
import { endOtherSessions, endOwnSession, listOwnSessions } from './own-session-api.ts'

const laptop = {
  id: 's1',
  startedAt: '2026-12-10T09:00:00.000Z',
  lastSeenAt: '2026-12-10T09:30:00.000Z',
  expiresAt: '2026-12-10T19:00:00.000Z',
  amr: ['pwd'],
  ipAddress: null,
  userAgent: null,
  clients: ['account-console'],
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

describe('own session API', () => {
  it('lists the own sessions', async () => {
    const requests = answer({ status: 200, data: [laptop] })

    await expect(listOwnSessions('shop')).resolves.toEqual([laptop])
    expect(requests).toEqual(['GET /realms/shop/account/sessions'])
  })

  it('ends one session', async () => {
    const requests = answer({ status: 204 })

    await endOwnSession('shop', 's1')

    expect(requests).toEqual(['DELETE /realms/shop/account/sessions/s1'])
  })

  it('ends the other sessions', async () => {
    const requests = answer({ status: 204 })

    await endOtherSessions('shop')

    expect(requests).toEqual(['DELETE /realms/shop/account/sessions'])
  })
})
