import { z } from 'zod'

export const userSchema = z.object({
  id: z.string(),
  username: z.string(),
  name: z.string().nullable(),
  email: z.string(),
  emailVerified: z.boolean(),
  enabled: z.boolean(),
  loginFailures: z.number(),
  lockedUntil: z.string().nullable(),
  otpConfigured: z.boolean(),
  anonymizedAt: z.string().nullable(),
})

export const userListSchema = z.array(userSchema)

export type User = z.infer<typeof userSchema>
