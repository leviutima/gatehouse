import { ZodError } from 'zod'
import { describe, expect, it } from 'vitest'
import { adminHttp } from '@/shared/api'
import { fakeAdapter } from '@/shared/api/testing/fake-adapter.ts'
import type { FakeResponse } from '@/shared/api/testing/fake-adapter.ts'
import { listAuditEvents } from './audit-event-api.ts'

const signIn = {
  id: 'e1',
  type: 'sign_in',
  category: 'access',
  actor: { id: 'u1', name: 'ana', realm: 'shop' },
  user: { id: 'u1', name: 'ana' },
  subject: null,
  clientId: 'web',
  details: ['pwd'],
  ipAddress: '203.0.113.7',
  userAgent: null,
  createdAt: '2026-12-25T12:00:00.000Z',
}

function answer(response: FakeResponse) {
  const requests: { url?: string; params: unknown }[] = []
  adminHttp.defaults.adapter = fakeAdapter((config) => {
    requests.push({ url: config.url, params: config.params })
    return response
  })
  return requests
}

describe('listAuditEvents', () => {
  it('reads a page of events and the total', async () => {
    const requests = answer({ status: 200, data: [signIn], headers: { 'X-Total-Count': '51' } })
    const page = { offset: 50, limit: 50, category: 'access', userId: 'u1' } as const

    await expect(listAuditEvents('my shop', page)).resolves.toEqual({
      events: [signIn],
      total: 51,
    })
    expect(requests).toEqual([{ url: '/admin/realms/my%20shop/audit', params: page }])
  })

  it('accepts a type this version of the console does not know', async () => {
    answer({
      status: 200,
      data: [{ ...signIn, type: 'something_new' }],
      headers: { 'X-Total-Count': '1' },
    })

    await expect(listAuditEvents('shop', { offset: 0, limit: 50 })).resolves.toMatchObject({
      events: [{ type: 'something_new' }],
    })
  })

  it('refuses an answer without the total', async () => {
    answer({ status: 200, data: [signIn] })

    await expect(listAuditEvents('shop', { offset: 0, limit: 50 })).rejects.toThrow(ZodError)
  })
})
