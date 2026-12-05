import { encodeBase64Url } from '@/shared/lib/base64url'

const RANDOM_BYTES = 32

export function randomToken(): string {
  return encodeBase64Url(crypto.getRandomValues(new Uint8Array(RANDOM_BYTES)))
}

export async function s256Challenge(verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(verifier),
  )
  return encodeBase64Url(new Uint8Array(digest))
}
