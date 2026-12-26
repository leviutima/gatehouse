import { z } from 'zod'

export const accountSchema = z.object({
  realmDisplayName: z.string(),
  username: z.string(),
  name: z.string().nullable(),
  email: z.string(),
  emailVerified: z.boolean(),
  canChangeEmail: z.boolean(),
  otpConfigured: z.boolean(),
  otpRequired: z.boolean(),
  recoveryCodesLeft: z.number(),
  passwordMinLength: z.number(),
  createdAt: z.string(),
})

export type Account = z.infer<typeof accountSchema>

export const otpSetupSchema = z.object({
  setupToken: z.string(),
  secret: z.string(),
  otpauthUri: z.string(),
  qrCode: z.object({ size: z.number(), path: z.string() }),
})

export type OtpSetup = z.infer<typeof otpSetupSchema>

export const recoveryCodesSchema = z.object({ recoveryCodes: z.array(z.string()) })
