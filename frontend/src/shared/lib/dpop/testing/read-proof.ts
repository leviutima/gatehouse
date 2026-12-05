import { decodeBase64Url } from '@/shared/lib/base64url'
import type { DpopPublicJwk } from '../dpop-key/dpop-key.ts'

export interface ReadProof {
  header: { typ: string; alg: string; jwk: DpopPublicJwk }
  payload: {
    jti: string
    htm: string
    htu: string
    iat: number
    nonce?: string
    ath?: string
  }
}

export async function readProof(proof: string): Promise<ReadProof> {
  const [header, payload, signature] = proof.split('.')
  const read = {
    header: decodeJson(header) as ReadProof['header'],
    payload: decodeJson(payload) as ReadProof['payload'],
  }
  const key = await crypto.subtle.importKey(
    'jwk',
    read.header.jwk,
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['verify'],
  )
  const verified = await crypto.subtle.verify(
    { name: 'ECDSA', hash: 'SHA-256' },
    key,
    decodeBase64Url(signature),
    new TextEncoder().encode(`${header}.${payload}`),
  )
  if (!verified) {
    throw new Error('The DPoP proof signature does not match its key')
  }
  return read
}

function decodeJson(segment: string): unknown {
  return JSON.parse(new TextDecoder().decode(decodeBase64Url(segment)))
}
