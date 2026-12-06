import { AxiosHeaders } from 'axios'
import type { AxiosResponse } from 'axios'

type ResponseHeaders = AxiosResponse['headers']

export function dpopNonce(headers: ResponseHeaders | undefined): string | null {
  const nonce = headerValue(headers, 'DPoP-Nonce')
  return nonce || null
}

export function asksForDpopNonce(headers: ResponseHeaders | undefined): boolean {
  const challenge = headerValue(headers, 'WWW-Authenticate')
  return /^DPoP\b/i.test(challenge) && /error="use_dpop_nonce"/.test(challenge)
}

function headerValue(headers: ResponseHeaders | undefined, name: string): string {
  if (!headers) {
    return ''
  }
  const value = AxiosHeaders.from(headers as AxiosHeaders).get(name)
  return typeof value === 'string' ? value.trim() : ''
}
