import { describe, expect, it } from 'vitest'
import { decodeBase64Url, encodeBase64Url } from './base64url.ts'

describe('base64url', () => {
  it('uses the URL-safe alphabet without padding', () => {
    expect(encodeBase64Url(new Uint8Array([251, 255, 254, 1]))).toBe('-__-AQ')
  })

  it('decodes what it encodes', () => {
    const bytes = new Uint8Array([0, 62, 63, 251, 255, 254, 1])

    expect(decodeBase64Url(encodeBase64Url(bytes))).toEqual(bytes)
  })
})
