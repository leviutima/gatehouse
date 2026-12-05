import { encodeBase64Url } from '@/shared/lib/base64url'

const KEY_ALGORITHM = { name: 'ECDSA', namedCurve: 'P-256' } as const
const SIGNATURE_ALGORITHM = { name: 'ECDSA', hash: 'SHA-256' } as const
const PROOF_TYPE = 'dpop+jwt'
const PROOF_ALGORITHM = 'ES256'

export interface DpopPublicJwk {
  kty: 'EC'
  crv: 'P-256'
  x: string
  y: string
}

export interface DpopProofRequest {
  method: string
  url: string
  accessToken?: string
}

export class DpopKey {
  readonly publicJwk: DpopPublicJwk
  private readonly privateKey: CryptoKey
  private readonly now: () => number
  private latestNonce: string | null = null

  private constructor(
    privateKey: CryptoKey,
    publicJwk: DpopPublicJwk,
    now: () => number,
  ) {
    this.privateKey = privateKey
    this.publicJwk = publicJwk
    this.now = now
  }

  static async generate(now: () => number = Date.now): Promise<DpopKey> {
    const { privateKey, publicKey } = await crypto.subtle.generateKey(
      KEY_ALGORITHM,
      false,
      ['sign', 'verify'],
    )
    const { x, y } = await crypto.subtle.exportKey('jwk', publicKey)
    if (!x || !y) {
      throw new Error('The DPoP public key could not be exported')
    }
    return new DpopKey(privateKey, { kty: 'EC', crv: 'P-256', x, y }, now)
  }

  get nonce(): string | null {
    return this.latestNonce
  }

  rememberNonce(nonce: string | null): void {
    if (nonce) {
      this.latestNonce = nonce
    }
  }

  async proof({ method, url, accessToken }: DpopProofRequest): Promise<string> {
    const header = { typ: PROOF_TYPE, alg: PROOF_ALGORITHM, jwk: this.publicJwk }
    const payload = {
      jti: crypto.randomUUID(),
      htm: method.toUpperCase(),
      htu: proofTarget(url),
      iat: Math.floor(this.now() / 1000),
      ...(this.latestNonce ? { nonce: this.latestNonce } : {}),
      ...(accessToken === undefined
        ? {}
        : { ath: await accessTokenHash(accessToken) }),
    }
    const signingInput = `${encodeJson(header)}.${encodeJson(payload)}`
    const signature = await crypto.subtle.sign(
      SIGNATURE_ALGORITHM,
      this.privateKey,
      new TextEncoder().encode(signingInput),
    )
    return `${signingInput}.${encodeBase64Url(new Uint8Array(signature))}`
  }
}

export async function accessTokenHash(accessToken: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(accessToken),
  )
  return encodeBase64Url(new Uint8Array(digest))
}

export function proofTarget(url: string): string {
  const target = new URL(url)
  target.search = ''
  target.hash = ''
  return target.toString()
}

function encodeJson(value: object): string {
  return encodeBase64Url(new TextEncoder().encode(JSON.stringify(value)))
}
