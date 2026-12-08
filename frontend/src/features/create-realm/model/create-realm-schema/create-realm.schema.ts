import { z } from 'zod'
import { loginIdentifiers } from '@/entities/realm'
import type { NewRealm } from '@/entities/realm'
import { validationKey } from '@/shared/config'

export const createRealmSchema = z
  .object({
    name: z.string().trim().min(1, validationKey('enterName')),
    displayName: z.string().trim().min(1, validationKey('enterDisplayName')),
    loginIdentifier: z.enum(loginIdentifiers),
    withAdmin: z.boolean(),
    adminUsername: z.string().trim(),
    adminEmail: z.string().trim(),
    adminPassword: z.string(),
  })
  .superRefine((values, context) => {
    if (!values.withAdmin) {
      return
    }
    if (values.loginIdentifier !== 'EMAIL' && !values.adminUsername) {
      context.addIssue({
        code: 'custom',
        path: ['adminUsername'],
        message: validationKey('enterUsername'),
      })
    }
    if (!z.email().safeParse(values.adminEmail).success) {
      context.addIssue({
        code: 'custom',
        path: ['adminEmail'],
        message: validationKey('enterValidEmail'),
      })
    }
    if (!values.adminPassword) {
      context.addIssue({
        code: 'custom',
        path: ['adminPassword'],
        message: validationKey('enterPassword'),
      })
    }
  })

export type CreateRealmValues = z.infer<typeof createRealmSchema>

export const emptyRealmForm: CreateRealmValues = {
  name: '',
  displayName: '',
  loginIdentifier: 'USERNAME_OR_EMAIL',
  withAdmin: false,
  adminUsername: '',
  adminEmail: '',
  adminPassword: '',
}

export function toNewRealm(values: CreateRealmValues): NewRealm {
  const realm: NewRealm = {
    name: values.name,
    displayName: values.displayName,
    loginIdentifier: values.loginIdentifier,
  }
  if (!values.withAdmin) {
    return realm
  }
  return {
    ...realm,
    admin: {
      username:
        values.loginIdentifier === 'EMAIL' ? undefined : values.adminUsername,
      email: values.adminEmail,
      password: values.adminPassword,
    },
  }
}
