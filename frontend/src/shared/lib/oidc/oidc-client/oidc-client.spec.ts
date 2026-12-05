import { beforeEach, describe, expect, it } from 'vitest'
import { DpopKey } from '@/shared/lib/dpop'
import { readProof } from '@/shared/lib/dpop/testing/read-proof.ts'
import {
  authorizationCode,
  authorizationUrl,
  exchangeCode,
  fetchProviderMetadata,
  logoutUrl,
  refreshTokens,
  verifiedIdTokenClaims,
} from './oidc-client.ts'
import type { OidcConfig } from '../oidc-config/oidc-config.ts'
import { fakeJwt, providerMetadata } from '../testing/fixtures.ts'
import { stubOidcHttp } from '../testing/stub-oidc-http.ts'

const config: OidcConfig = {
  issuer: 'http://id.test/realms/master',
  clientId: 'admin-console',
  scope: 'openid profile email',
  redirectUri: 'http://console.test/callback',
  postLogoutRedirectUri: 'http://console.test/',
}
const transaction = { state: 'state-1', nonce: 'nonce-1', codeVerifier: 'v-1' }

describe('fetchProviderMetadata', () => {
  it('returns the document of the configured issuer', async () => {
    stubOidcHttp(() => ({ status: 200, data: providerMetadata }))

    await expect(fetchProviderMetadata(config)).resolves.toEqual(
      providerMetadata,
    )
  })

  it('rejects a document published for another issuer', async () => {
    stubOidcHttp(() => ({
      status: 200,
      data: { ...providerMetadata, issuer: 'http://evil.test' },
    }))

    await expect(fetchProviderMetadata(config)).rejects.toMatchObject({
      code: 'issuer_mismatch',
    })
  })

  it('rejects a document without the endpoints it needs', async () => {
    stubOidcHttp(() => ({ status: 200, data: { issuer: config.issuer } }))

    await expect(fetchProviderMetadata(config)).rejects.toMatchObject({
      code: 'invalid_response',
    })
  })

  it('reports an unavailable document', async () => {
    stubOidcHttp(() => ({ status: 404 }))

    await expect(fetchProviderMetadata(config)).rejects.toMatchObject({
      code: 'discovery_failed',
    })
  })
})

describe('authorizationUrl', () => {
  it('asks for a code protected by an S256 challenge', () => {
    const url = new URL(
      authorizationUrl(providerMetadata, config, transaction, 'challenge-1'),
    )

    expect(Object.fromEntries(url.searchParams)).toEqual({
      response_type: 'code',
      client_id: 'admin-console',
      redirect_uri: 'http://console.test/callback',
      scope: 'openid profile email',
      state: 'state-1',
      nonce: 'nonce-1',
      code_challenge: 'challenge-1',
      code_challenge_method: 'S256',
    })
  })
})

describe('authorizationCode', () => {
  const response = (values: Record<string, string>) =>
    new URLSearchParams({
      state: 'state-1',
      iss: config.issuer,
      ...values,
    })

  it('returns the code of a response matching the transaction', () => {
    expect(
      authorizationCode(response({ code: 'code-1' }), config, transaction),
    ).toBe('code-1')
  })

  it('rejects a response with another state', () => {
    expect(() =>
      authorizationCode(
        response({ code: 'code-1', state: 'forged' }),
        config,
        transaction,
      ),
    ).toThrow(expect.objectContaining({ code: 'state_mismatch' }))
  })

  it('rejects a response from another issuer', () => {
    expect(() =>
      authorizationCode(
        response({ code: 'code-1', iss: 'http://evil.test' }),
        config,
        transaction,
      ),
    ).toThrow(expect.objectContaining({ code: 'issuer_mismatch' }))
  })

  it('surfaces the error sent by the provider', () => {
    expect(() =>
      authorizationCode(
        response({ error: 'invalid_scope', error_description: 'Bad scope' }),
        config,
        transaction,
      ),
    ).toThrow(
      expect.objectContaining({ code: 'invalid_scope', message: 'Bad scope' }),
    )
  })
})

describe('exchangeCode', () => {
  let dpop: DpopKey

  beforeEach(async () => {
    dpop = await DpopKey.generate()
  })

  it('sends the code with its verifier, a DPoP proof and no client secret', async () => {
    const requests: {
      url?: string
      body: URLSearchParams
      proof: unknown
    }[] = []
    stubOidcHttp((request) => {
      requests.push({
        url: request.url,
        body: new URLSearchParams(request.data as string),
        proof: request.headers.get('DPoP'),
      })
      return {
        status: 200,
        data: {
          access_token: 'access',
          token_type: 'DPoP',
          expires_in: 300,
          id_token: 'id',
          refresh_token: 'refresh',
        },
      }
    })

    const tokens = await exchangeCode(
      providerMetadata,
      config,
      'code-1',
      'v-1',
      dpop,
    )

    expect(requests[0].url).toBe(providerMetadata.token_endpoint)
    expect(Object.fromEntries(requests[0].body)).toEqual({
      grant_type: 'authorization_code',
      client_id: 'admin-console',
      redirect_uri: 'http://console.test/callback',
      code: 'code-1',
      code_verifier: 'v-1',
    })
    const proof = await readProof(requests[0].proof as string)
    expect(proof.header.jwk).toEqual(dpop.publicJwk)
    expect(proof.payload).toMatchObject({
      htm: 'POST',
      htu: providerMetadata.token_endpoint,
    })
    expect(proof.payload.ath).toBeUndefined()
    expect(tokens).toEqual({
      accessToken: 'access',
      tokenType: 'DPoP',
      idToken: 'id',
      refreshToken: 'refresh',
      expiresInSeconds: 300,
    })
  })

  it('retries once with the nonce the token endpoint asks for', async () => {
    const proofs: string[] = []
    stubOidcHttp((request) => {
      proofs.push(request.headers.get('DPoP') as string)
      return proofs.length === 1
        ? {
            status: 400,
            data: { error: 'use_dpop_nonce' },
            headers: { 'DPoP-Nonce': 'nonce-1' },
          }
        : {
            status: 200,
            data: { access_token: 'access', token_type: 'DPoP', expires_in: 300 },
            headers: { 'DPoP-Nonce': 'nonce-2' },
          }
    })

    await exchangeCode(providerMetadata, config, 'code-1', 'v-1', dpop)

    const [first, retry] = await Promise.all(proofs.map(readProof))
    expect(first.payload.nonce).toBeUndefined()
    expect(retry.payload.nonce).toBe('nonce-1')
    expect(retry.payload.jti).not.toBe(first.payload.jti)
    expect(dpop.nonce).toBe('nonce-2')
  })

  it('gives up when the retry is asked for a nonce again', async () => {
    let calls = 0
    stubOidcHttp(() => {
      calls += 1
      return {
        status: 400,
        data: { error: 'use_dpop_nonce' },
        headers: { 'DPoP-Nonce': `nonce-${calls}` },
      }
    })

    await expect(
      exchangeCode(providerMetadata, config, 'code-1', 'v-1', dpop),
    ).rejects.toMatchObject({ code: 'use_dpop_nonce' })
    expect(calls).toBe(2)
  })

  it('keeps the nonce of a refused request', async () => {
    stubOidcHttp(() => ({
      status: 400,
      data: { error: 'invalid_grant' },
      headers: { 'DPoP-Nonce': 'nonce-1' },
    }))

    await expect(
      exchangeCode(providerMetadata, config, 'code-1', 'v-1', dpop),
    ).rejects.toMatchObject({ code: 'invalid_grant' })
    expect(dpop.nonce).toBe('nonce-1')
  })

  it('reads a token response without a type as a bearer token', async () => {
    stubOidcHttp(() => ({
      status: 200,
      data: { access_token: 'access', expires_in: 300 },
    }))

    await expect(
      exchangeCode(providerMetadata, config, 'code-1', 'v-1', dpop),
    ).resolves.toMatchObject({ tokenType: 'Bearer' })
  })

  it('surfaces the OAuth error of a refused request', async () => {
    stubOidcHttp(() => ({ status: 400, data: { error: 'invalid_grant' } }))

    await expect(
      exchangeCode(providerMetadata, config, 'code-1', 'v-1', dpop),
    ).rejects.toMatchObject({ code: 'invalid_grant' })
  })

  it('reports a refusal that is not an OAuth error', async () => {
    stubOidcHttp(() => ({ status: 502, data: '<html></html>' }))

    await expect(
      exchangeCode(providerMetadata, config, 'code-1', 'v-1', dpop),
    ).rejects.toMatchObject({ code: 'token_request_failed' })
  })

  it.each([
    ['without an access token', { expires_in: 300 }],
    [
      'with a token type it cannot use',
      { access_token: 'access', token_type: 'mac', expires_in: 300 },
    ],
  ])('rejects a response %s', async (_name, data) => {
    stubOidcHttp(() => ({ status: 200, data }))

    await expect(
      exchangeCode(providerMetadata, config, 'code-1', 'v-1', dpop),
    ).rejects.toMatchObject({ code: 'invalid_response' })
  })
})

describe('refreshTokens', () => {
  it('proves possession of the same key as the sign-in', async () => {
    const dpop = await DpopKey.generate()
    const requests: { body: URLSearchParams; proof: string }[] = []
    stubOidcHttp((request) => {
      requests.push({
        body: new URLSearchParams(request.data as string),
        proof: request.headers.get('DPoP') as string,
      })
      return {
        status: 200,
        data: { access_token: 'access-2', token_type: 'DPoP', expires_in: 300 },
      }
    })

    await refreshTokens(providerMetadata, config, 'refresh-1', dpop)

    expect(Object.fromEntries(requests[0].body)).toEqual({
      grant_type: 'refresh_token',
      client_id: 'admin-console',
      refresh_token: 'refresh-1',
    })
    const proof = await readProof(requests[0].proof)
    expect(proof.header.jwk).toEqual(dpop.publicJwk)
    expect(proof.payload).toMatchObject({
      htm: 'POST',
      htu: providerMetadata.token_endpoint,
    })
  })
})

describe('verifiedIdTokenClaims', () => {
  const claims = {
    iss: config.issuer,
    aud: 'admin-console',
    sub: 'user-1',
    nonce: 'nonce-1',
    preferred_username: 'joão',
  }

  it('returns the claims of a token issued for this sign-in', () => {
    expect(
      verifiedIdTokenClaims(fakeJwt(claims), config, 'nonce-1'),
    ).toEqual(claims)
  })

  it.each([
    ['issuer', { iss: 'http://evil.test' }],
    ['audience', { aud: 'other-client' }],
    ['nonce', { nonce: 'replayed' }],
  ])('rejects a token with another %s', (_name, override) => {
    expect(() =>
      verifiedIdTokenClaims(
        fakeJwt({ ...claims, ...override }),
        config,
        'nonce-1',
      ),
    ).toThrow(expect.objectContaining({ code: 'invalid_id_token' }))
  })

  it.each([
    [null],
    ['not-a-jwt'],
    [fakeJwt({ iss: config.issuer, aud: 42, sub: 'user-1' })],
  ])('rejects the token %s', (token) => {
    expect(() => verifiedIdTokenClaims(token, config, 'nonce-1')).toThrow(
      expect.objectContaining({ code: 'invalid_id_token' }),
    )
  })
})

describe('logoutUrl', () => {
  it('identifies the session and returns to the console', () => {
    const url = new URL(logoutUrl(providerMetadata, config, 'id-token'))

    expect(Object.fromEntries(url.searchParams)).toEqual({
      id_token_hint: 'id-token',
      post_logout_redirect_uri: 'http://console.test/',
    })
  })
})
