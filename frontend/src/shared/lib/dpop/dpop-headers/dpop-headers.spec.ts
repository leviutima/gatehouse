import { AxiosHeaders } from 'axios'
import { describe, expect, it } from 'vitest'
import { asksForDpopNonce, dpopNonce } from './dpop-headers.ts'

describe('dpopNonce', () => {
  it('reads the nonce whatever the header case', () => {
    expect(dpopNonce(new AxiosHeaders({ 'dpop-nonce': 'nonce-1' }))).toBe(
      'nonce-1',
    )
    expect(dpopNonce({ 'DPoP-Nonce': 'nonce-2' })).toBe('nonce-2')
  })

  it('reports a response without a nonce', () => {
    expect(dpopNonce(new AxiosHeaders())).toBeNull()
    expect(dpopNonce(undefined)).toBeNull()
  })
})

describe('asksForDpopNonce', () => {
  it('recognises the challenge for a fresh nonce', () => {
    expect(
      asksForDpopNonce({
        'www-authenticate': 'DPoP error="use_dpop_nonce", algs="ES256"',
      }),
    ).toBe(true)
  })

  it.each([
    ['DPoP error="invalid_dpop_proof", algs="ES256"'],
    ['DPoP error="invalid_token", algs="ES256"'],
    ['Bearer error="invalid_token"'],
    [''],
  ])('ignores the challenge %s', (challenge) => {
    expect(asksForDpopNonce({ 'www-authenticate': challenge })).toBe(false)
  })
})
