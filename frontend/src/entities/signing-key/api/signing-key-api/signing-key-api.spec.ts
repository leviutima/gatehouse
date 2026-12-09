import { ZodError } from 'zod'
import { describe, expect, it } from 'vitest'
import { adminHttp } from '@/shared/api'
import { fakeAdapter } from '@/shared/api/testing/fake-adapter.ts'
import type { FakeResponse } from '@/shared/api/testing/fake-adapter.ts'
import { listSigningKeys, revokeSigningKey, rotateSigningKey } from './signing-key-api.ts'

const active = {
  kid: 'k2',
  algorithm: 'ES256',
  status: 'ACTIVE',
  createdAt: '2026-12-09T12:00:00.000Z',
  retireAt: null,
}

function answer(response: FakeResponse) {
  const requests: string[] = []
  adminHttp.defaults.adapter = fakeAdapter((config) => {
    requests.push(`${config.method?.toUpperCase()} ${config.url}`)
    return response
  })
  return requests
}

describe('signing key API', () => {
  it('lists the keys of a realm', async () => {
    const requests = answer({ status: 200, data: [active] })

    await expect(listSigningKeys('shop')).resolves.toEqual([active])
    expect(requests).toEqual(['GET /admin/realms/shop/keys'])
  })

  it('rejects a key with an unknown status', async () => {
    answer({ status: 200, data: [{ ...active, status: 'RETIRED' }] })

    await expect(listSigningKeys('shop')).rejects.toBeInstanceOf(ZodError)
  })

  it('rotates the key and returns the new one', async () => {
    const requests = answer({ status: 201, data: active })

    await expect(rotateSigningKey('shop')).resolves.toEqual(active)
    expect(requests).toEqual(['POST /admin/realms/shop/keys/rotate'])
  })

  it('revokes a key by its kid', async () => {
    const requests = answer({ status: 204 })

    await revokeSigningKey('shop', 'k1')

    expect(requests).toEqual(['DELETE /admin/realms/shop/keys/k1'])
  })
})
