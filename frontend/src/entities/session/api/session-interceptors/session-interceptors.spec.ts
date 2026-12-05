import axios from 'axios'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { hasHttpStatus } from '@/shared/api'
import { fakeAdapter } from '@/shared/api/testing/fake-adapter.ts'
import type { FakeResponse } from '@/shared/api/testing/fake-adapter.ts'
import { accessTokenHash, DpopKey } from '@/shared/lib/dpop'
import { readProof } from '@/shared/lib/dpop/testing/read-proof.ts'
import { SessionExpiredError } from '../../model/auth-session/auth-session.ts'
import type { AuthSession } from '../../model/auth-session/auth-session.ts'
import { installSessionInterceptors } from './session-interceptors.ts'

const realms = [{ name: 'master' }]

const nonceChallenge: FakeResponse = {
  status: 401,
  headers: {
    'WWW-Authenticate': 'DPoP error="use_dpop_nonce", algs="ES256"',
    'DPoP-Nonce': 'nonce-1',
  },
}

describe('installSessionInterceptors', () => {
  const endpoint = vi.fn<(authorization: unknown) => FakeResponse>()
  const proofs: string[] = []
  const session = {
    validAccessToken: vi.fn<AuthSession['validAccessToken']>(),
    renewAccessToken: vi.fn<AuthSession['renewAccessToken']>(),
    redirectToLogin: vi.fn<AuthSession['redirectToLogin']>(),
    boundKey: vi.fn<AuthSession['boundKey']>(),
  }
  const http = axios.create({
    baseURL: 'http://id.test',
    adapter: fakeAdapter((config) => {
      const proof = config.headers.get('DPoP')
      if (typeof proof === 'string') {
        proofs.push(proof)
      }
      return endpoint(config.headers.get('Authorization'))
    }),
  })
  installSessionInterceptors(http, session as unknown as AuthSession)

  beforeEach(() => {
    vi.resetAllMocks()
    proofs.length = 0
    session.validAccessToken.mockResolvedValue('access-1')
    session.renewAccessToken.mockResolvedValue('access-2')
    session.boundKey.mockReturnValue(null)
  })

  describe('with a bearer token', () => {
    it('calls the API with the bearer token and no proof', async () => {
      endpoint.mockReturnValueOnce({ status: 200, data: realms })

      const response = await http.get('/admin/realms')

      expect(response.data).toEqual(realms)
      expect(endpoint).toHaveBeenCalledWith('Bearer access-1')
      expect(proofs).toEqual([])
    })

    it('retries once with a renewed token after a 401', async () => {
      endpoint.mockReturnValueOnce({ status: 401 })
      endpoint.mockReturnValueOnce({ status: 200, data: realms })

      const response = await http.get('/admin/realms')

      expect(response.data).toEqual(realms)
      expect(endpoint).toHaveBeenLastCalledWith('Bearer access-2')
    })

    it('sends the user to the login when the renewed token is refused too', async () => {
      endpoint.mockReturnValue({ status: 401 })

      await expect(http.get('/admin/realms')).rejects.toBeInstanceOf(
        SessionExpiredError,
      )

      expect(endpoint).toHaveBeenCalledTimes(2)
      expect(session.redirectToLogin).toHaveBeenCalledOnce()
    })

    it('sends the user to the login when the session has expired', async () => {
      session.validAccessToken.mockRejectedValue(new SessionExpiredError())

      await expect(http.get('/admin/realms')).rejects.toBeInstanceOf(
        SessionExpiredError,
      )

      expect(endpoint).not.toHaveBeenCalled()
      expect(session.redirectToLogin).toHaveBeenCalledOnce()
    })

    it('sends the user to the login when the renewal finds the session expired', async () => {
      endpoint.mockReturnValueOnce({ status: 401 })
      session.renewAccessToken.mockRejectedValue(new SessionExpiredError())

      await expect(http.get('/admin/realms')).rejects.toBeInstanceOf(
        SessionExpiredError,
      )

      expect(session.redirectToLogin).toHaveBeenCalledOnce()
    })

    it('reports a forbidden answer without leaving the page', async () => {
      endpoint.mockReturnValueOnce({ status: 403 })

      const failure = await http
        .get('/admin/realms')
        .catch((error: unknown) => error)

      expect(hasHttpStatus(failure, 403)).toBe(true)
      expect(session.redirectToLogin).not.toHaveBeenCalled()
      expect(session.renewAccessToken).not.toHaveBeenCalled()
    })
  })

  describe('with a DPoP-bound token', () => {
    let key: DpopKey

    beforeAll(async () => {
      key = await DpopKey.generate()
    })

    beforeEach(() => {
      session.boundKey.mockReturnValue(key)
    })

    it('proves possession of the key for the exact request', async () => {
      endpoint.mockReturnValueOnce({ status: 200, data: realms })

      await http.get('/admin/realms', { params: { first: 0 } })

      expect(endpoint).toHaveBeenCalledWith('DPoP access-1')
      const proof = await readProof(proofs[0])
      expect(proof.header.jwk).toEqual(key.publicJwk)
      expect(proof.payload).toMatchObject({
        htm: 'GET',
        htu: 'http://id.test/admin/realms',
        ath: await accessTokenHash('access-1'),
      })
    })

    it('keeps the nonce of a successful answer for the next proof', async () => {
      endpoint.mockReturnValueOnce({
        status: 200,
        data: realms,
        headers: { 'DPoP-Nonce': 'nonce-ok' },
      })
      endpoint.mockReturnValueOnce({ status: 204 })

      await http.get('/admin/realms')
      await http.delete('/admin/realms/shop')

      const proof = await readProof(proofs[1])
      expect(proof.payload).toMatchObject({
        htm: 'DELETE',
        htu: 'http://id.test/admin/realms/shop',
        nonce: 'nonce-ok',
      })
    })

    it('retries once with the nonce the API asks for, without renewing the token', async () => {
      endpoint.mockReturnValueOnce(nonceChallenge)
      endpoint.mockReturnValueOnce({ status: 200, data: realms })

      const response = await http.get('/admin/realms')

      expect(response.data).toEqual(realms)
      expect(session.renewAccessToken).not.toHaveBeenCalled()
      expect(endpoint).toHaveBeenLastCalledWith('DPoP access-1')
      const [first, retry] = await Promise.all(proofs.map(readProof))
      expect(retry.payload.nonce).toBe('nonce-1')
      expect(retry.payload.jti).not.toBe(first.payload.jti)
    })

    it('stops after one nonce retry', async () => {
      endpoint.mockReturnValue(nonceChallenge)

      const failure = await http
        .get('/admin/realms')
        .catch((error: unknown) => error)

      expect(hasHttpStatus(failure, 401)).toBe(true)
      expect(endpoint).toHaveBeenCalledTimes(2)
      expect(session.renewAccessToken).not.toHaveBeenCalled()
    })

    it('renews the token with a new proof when the nonce retry is refused', async () => {
      endpoint.mockReturnValueOnce(nonceChallenge)
      endpoint.mockReturnValueOnce({ status: 401 })
      endpoint.mockReturnValueOnce({ status: 200, data: realms })

      const response = await http.get('/admin/realms')

      expect(response.data).toEqual(realms)
      expect(endpoint).toHaveBeenLastCalledWith('DPoP access-2')
      const renewed = await readProof(proofs[2])
      expect(renewed.payload.ath).toBe(await accessTokenHash('access-2'))
    })

    it('renews the token with a new proof after any other 401', async () => {
      endpoint.mockReturnValueOnce({
        status: 401,
        headers: { 'WWW-Authenticate': 'DPoP error="invalid_token"' },
      })
      endpoint.mockReturnValueOnce({ status: 200, data: realms })

      await http.get('/admin/realms')

      expect(endpoint).toHaveBeenLastCalledWith('DPoP access-2')
      const [first, retry] = await Promise.all(proofs.map(readProof))
      expect(retry.payload.jti).not.toBe(first.payload.jti)
      expect(retry.payload.ath).toBe(await accessTokenHash('access-2'))
    })
  })
})
