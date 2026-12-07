import { z } from 'zod'
import type { Realm, RealmSettings } from '@/entities/realm'
import { validationKey } from '@/shared/config'
import { minutesToSeconds, secondsToMinutes } from '@/shared/lib/duration'

export const loginFailuresRange = { min: 1, max: 100 } as const
export const lockoutMinutesRange = { min: 1, max: 1_440 } as const

const loginFailuresMessage = validationKey('loginFailuresRange')
const lockoutMinutesMessage = validationKey('lockoutMinutesRange')

const wholeNumber = z
  .number({ error: validationKey('wholeNumber') })
  .int(validationKey('wholeNumber'))
const numberInput = z.union([z.number(), z.nan()])

function within(value: number, range: { min: number; max: number }): boolean {
  return Number.isFinite(value) && value >= range.min && value <= range.max
}

export const realmSettingsFormSchema = z
  .object({
    displayName: z.string().trim().min(1, validationKey('enterDisplayName')),
    enabled: z.boolean(),
    passwordMinLength: wholeNumber,
    accessTokenLifespan: wholeNumber,
    sessionIdleTimeout: wholeNumber,
    sessionMaxLifespan: wholeNumber,
    bruteForceProtected: z.boolean(),
    maxLoginFailures: numberInput,
    lockoutMinutes: numberInput,
    otpRequired: z.boolean(),
  })
  .superRefine((values, context) => {
    if (!values.bruteForceProtected) {
      return
    }
    if (
      !Number.isInteger(values.maxLoginFailures) ||
      !within(values.maxLoginFailures, loginFailuresRange)
    ) {
      context.addIssue({
        code: 'custom',
        path: ['maxLoginFailures'],
        message: loginFailuresMessage,
      })
    }
    if (!within(values.lockoutMinutes, lockoutMinutesRange)) {
      context.addIssue({
        code: 'custom',
        path: ['lockoutMinutes'],
        message: lockoutMinutesMessage,
      })
    }
  })

export type RealmSettingsFormValues = z.infer<typeof realmSettingsFormSchema>

export function realmSettingsFormValues(realm: Realm): RealmSettingsFormValues {
  return {
    displayName: realm.displayName,
    enabled: realm.enabled,
    passwordMinLength: realm.passwordMinLength,
    accessTokenLifespan: realm.accessTokenLifespan,
    sessionIdleTimeout: realm.sessionIdleTimeout,
    sessionMaxLifespan: realm.sessionMaxLifespan,
    bruteForceProtected: realm.bruteForceProtected,
    maxLoginFailures: realm.maxLoginFailures,
    lockoutMinutes: secondsToMinutes(realm.lockoutDuration),
    otpRequired: realm.otpRequired,
  }
}

export function toRealmSettings(
  values: RealmSettingsFormValues,
): Partial<RealmSettings> {
  const { maxLoginFailures, lockoutMinutes, ...rest } = values
  if (!values.bruteForceProtected) {
    return rest
  }
  return { ...rest, maxLoginFailures, lockoutDuration: minutesToSeconds(lockoutMinutes) }
}

type ServerFieldError = {
  field: 'maxLoginFailures' | 'lockoutMinutes'
  message: string
}

export function serverFieldError(
  code: string | undefined,
  message: string | undefined,
): ServerFieldError | undefined {
  if (code !== 'invalid_realm_configuration' || !message) {
    return undefined
  }
  if (message.startsWith('Max login failures')) {
    return { field: 'maxLoginFailures', message: loginFailuresMessage }
  }
  if (message.startsWith('Lockout duration')) {
    return { field: 'lockoutMinutes', message: lockoutMinutesMessage }
  }
  return undefined
}
