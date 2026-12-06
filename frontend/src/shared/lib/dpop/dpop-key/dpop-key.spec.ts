import { describe, expect, it } from 'vitest'
import { readProof } from '../testing/read-proof.ts'
import { accessTokenHash, DpopKey, proofTarget } from './dpop-key.ts'

const NOW = 1_764_000_000_000

describe('DpopKey', () => {
  it('publishes only the public part of a P-256 key', async () => {
    const key = await DpopKey.generate()

    expect(Object.keys(key.publicJwk).sort()).toEqual(['crv', 'kty', 'x', 'y'])
    expect(key.publicJwk).toMatchObject({ kty: 'EC', crv: 'P-256' })
  })

  it('signs a proof that verifies against its own key and names the request', async () => {
    const key = await DpopKey.generate(() => NOW)

    const proof = await readProof(
      await key.proof({
        method: 'post',
        url: 'http://id.test/realms/master/protocol/openid-connect/token',
      }),
    )

    expect(proof.header).toEqual({
      typ: 'dpop+jwt',
      alg: 'ES256',
      jwk: key.publicJwk,
    })
    expect(proof.payload).toEqual({
      jti: expect.stringMatching(/^[0-9a-f-]{36}$/),
      htm: 'POST',
      htu: 'http://id.test/realms/master/protocol/openid-connect/token',
      iat: NOW / 1000,
    })
  })

  it('binds a resource proof to the access token', async () => {
    const key = await DpopKey.generate()

    const proof = await readProof(
      await key.proof({
        method: 'GET',
        url: 'http://id.test/admin/realms',
        accessToken: 'access-1',
      }),
    )

    expect(proof.payload.ath).toBe(await accessTokenHash('access-1'))
  })

  it('uses a new identifier for every proof', async () => {
    const key = await DpopKey.generate()
    const request = { method: 'GET', url: 'http://id.test/admin/realms' }

    const [first, second] = await Promise.all([
      key.proof(request).then(readProof),
      key.proof(request).then(readProof),
    ])

    expect(first.payload.jti).not.toBe(second.payload.jti)
  })

  it('carries the latest nonce the server sent', async () => {
    const key = await DpopKey.generate()
    const request = { method: 'GET', url: 'http://id.test/admin/realms' }

    const before = await readProof(await key.proof(request))
    key.rememberNonce('nonce-1')
    key.rememberNonce(null)
    const after = await readProof(await key.proof(request))

    expect(before.payload.nonce).toBeUndefined()
    expect(after.payload.nonce).toBe('nonce-1')
    expect(key.nonce).toBe('nonce-1')
  })

  it('makes different keys for different sessions', async () => {
    const [first, second] = await Promise.all([
      DpopKey.generate(),
      DpopKey.generate(),
    ])

    expect(first.publicJwk.x).not.toBe(second.publicJwk.x)
  })
})

describe('accessTokenHash', () => {
  it('matches the example of RFC 9449 section 7.1', async () => {
    await expect(
      accessTokenHash('Kz~8mXK1EalYznwH-LC-1fBAo.4Ljp~zsPE_NeO.gxU'),
    ).resolves.toBe('fUHyO2r2Z3DZ53EsNrWBb0xWXoaNy59IiKCAqksmQEo')
  })
})

describe('proofTarget', () => {
  it('keeps the URL without its query and fragment', () => {
    expect(proofTarget('http://id.test/admin/realms?first=0&max=20#top')).toBe(
      'http://id.test/admin/realms',
    )
  })
})
