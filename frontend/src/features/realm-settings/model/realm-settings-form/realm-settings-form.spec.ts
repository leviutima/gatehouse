import { describe, expect, it } from 'vitest'
import type { Realm } from '@/entities/realm'
import {
  realmSettingsFormSchema,
  realmSettingsFormValues,
  serverFieldError,
  toRealmSettings,
} from './realm-settings-form.ts'

const shop: Realm = {
  id: '1',
  name: 'shop',
  displayName: 'Shop',
  enabled: true,
  loginIdentifier: 'EMAIL',
  passwordMinLength: 8,
  accessTokenLifespan: 300,
  sessionIdleTimeout: 1800,
  sessionMaxLifespan: 36000,
  bruteForceProtected: true,
  maxLoginFailures: 5,
  lockoutDuration: 900,
  otpRequired: false,
  emailVerificationRequired: false,
  keyRotationDays: 90,
}

const valid = realmSettingsFormValues(shop)

function errorPaths(values: unknown) {
  const result = realmSettingsFormSchema.safeParse(values)
  return result.success ? [] : result.error.issues.map((issue) => issue.path.join('.'))
}

describe('realmSettingsFormValues', () => {
  it('shows the lockout duration in minutes', () => {
    expect(valid.lockoutMinutes).toBe(15)
    expect(valid.maxLoginFailures).toBe(5)
    expect(valid.bruteForceProtected).toBe(true)
  })
})

describe('realmSettingsFormSchema', () => {
  it('accepts the settings of a realm', () => {
    expect(errorPaths(valid)).toEqual([])
  })

  it.each([1, 100])('accepts %i max login failures', (maxLoginFailures) => {
    expect(errorPaths({ ...valid, maxLoginFailures })).toEqual([])
  })

  it.each([0, 101, 2.5, Number.NaN])('rejects %d max login failures', (maxLoginFailures) => {
    expect(errorPaths({ ...valid, maxLoginFailures })).toEqual(['maxLoginFailures'])
  })

  it.each([1, 1_440, 1.5])('accepts a lockout of %d minutes', (lockoutMinutes) => {
    expect(errorPaths({ ...valid, lockoutMinutes })).toEqual([])
  })

  it.each([0, 0.5, 1_441, Number.NaN])('rejects a lockout of %d minutes', (lockoutMinutes) => {
    expect(errorPaths({ ...valid, lockoutMinutes })).toEqual(['lockoutMinutes'])
  })

  it('ignores the lockout fields while protection is off', () => {
    expect(
      errorPaths({
        ...valid,
        bruteForceProtected: false,
        maxLoginFailures: Number.NaN,
        lockoutMinutes: 0,
      }),
    ).toEqual([])
  })
})

describe('key rotation', () => {
  it('starts turned off with the default interval when the realm rotates manually', () => {
    expect(realmSettingsFormValues({ ...shop, keyRotationDays: null })).toMatchObject({
      keyRotationEnabled: false,
      keyRotationDays: 90,
    })
  })

  it('checks the interval only while automatic rotation is on', () => {
    expect(errorPaths({ ...valid, keyRotationDays: 366 })).toEqual(['keyRotationDays'])
    expect(errorPaths({ ...valid, keyRotationDays: 1.5 })).toEqual(['keyRotationDays'])
    expect(errorPaths({ ...valid, keyRotationEnabled: false, keyRotationDays: Number.NaN })).toEqual(
      [],
    )
  })
})

describe('toRealmSettings', () => {
  it('sends the lockout duration in seconds', () => {
    expect(toRealmSettings({ ...valid, lockoutMinutes: 30 })).toEqual({
      displayName: 'Shop',
      enabled: true,
      passwordMinLength: 8,
      accessTokenLifespan: 300,
      sessionIdleTimeout: 1800,
      sessionMaxLifespan: 36000,
      bruteForceProtected: true,
      maxLoginFailures: 5,
      lockoutDuration: 1800,
      otpRequired: false,
      emailVerificationRequired: false,
      keyRotationDays: 90,
    })
  })

  it('sends whether the realm requires a verified email', () => {
    expect(
      toRealmSettings({ ...valid, emailVerificationRequired: true }).emailVerificationRequired,
    ).toBe(true)
  })

  it('sends whether the realm requires MFA', () => {
    expect(toRealmSettings({ ...valid, otpRequired: true }).otpRequired).toBe(true)
  })

  it('sends no rotation interval when automatic rotation is turned off', () => {
    expect(toRealmSettings({ ...valid, keyRotationEnabled: false }).keyRotationDays).toBeNull()
  })

  it('leaves the lockout settings as they are when protection is turned off', () => {
    const settings = toRealmSettings({ ...valid, bruteForceProtected: false })

    expect(settings.bruteForceProtected).toBe(false)
    expect(settings).not.toHaveProperty('maxLoginFailures')
    expect(settings).not.toHaveProperty('lockoutDuration')
  })
})

describe('serverFieldError', () => {
  it('puts a rejected failure count on its field', () => {
    expect(
      serverFieldError('invalid_realm_configuration', 'Max login failures must be between 1 and 100'),
    ).toEqual({ field: 'maxLoginFailures', message: 'validation.loginFailuresRange' })
  })

  it('speaks in minutes about a rejected lockout duration', () => {
    expect(
      serverFieldError(
        'invalid_realm_configuration',
        'Lockout duration must be between 60 and 86400 seconds',
      ),
    ).toEqual({ field: 'lockoutMinutes', message: 'validation.lockoutMinutesRange' })
  })

  it('puts a rejected rotation interval on its field', () => {
    expect(
      serverFieldError('invalid_realm_configuration', 'Key rotation must be every 1 to 365 days'),
    ).toEqual({ field: 'keyRotationDays', message: 'validation.keyRotationDaysRange' })
  })

  it.each([
    ['invalid_realm_configuration', 'Session idle timeout cannot exceed the session max lifespan'],
    ['realm_status_requires_global_admin', 'Max login failures'],
    [undefined, undefined],
  ])('leaves other errors to the form (%s)', (code, message) => {
    expect(serverFieldError(code, message)).toBeUndefined()
  })
})
