import { describe, expect, it } from 'vitest'
import { envSchema, resolveEnv } from './env.ts'

describe('resolveEnv', () => {
  const buildTime = { VITE_GATEHOUSE_ISSUER: 'http://localhost:9000' }

  it('prefers the issuer the server gives at runtime', () => {
    expect(resolveEnv(buildTime, 'https://id.example.com')).toEqual({
      VITE_GATEHOUSE_ISSUER: 'https://id.example.com',
    })
  })

  it('falls back to the issuer of the build', () => {
    expect(resolveEnv(buildTime, undefined)).toEqual(buildTime)
  })
})

describe('envSchema', () => {
  it('accepts the URL of Gatehouse', () => {
    expect(
      envSchema.parse({ VITE_GATEHOUSE_ISSUER: 'https://id.example.com' }),
    ).toEqual({ VITE_GATEHOUSE_ISSUER: 'https://id.example.com' })
  })

  it.each([
    ['a missing value', {}],
    ['a value that is not a URL', { VITE_GATEHOUSE_ISSUER: 'id.example.com' }],
    ['another protocol', { VITE_GATEHOUSE_ISSUER: 'ftp://id.example.com' }],
  ])('rejects %s', (_name, raw) => {
    expect(envSchema.safeParse(raw).success).toBe(false)
  })
})
