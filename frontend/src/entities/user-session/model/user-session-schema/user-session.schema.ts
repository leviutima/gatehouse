import { z } from 'zod'

export const userSessionSchema = z.object({
  id: z.string(),
  startedAt: z.string(),
  lastSeenAt: z.string(),
  expiresAt: z.string(),
  amr: z.array(z.string()),
  ipAddress: z.string().nullable(),
  userAgent: z.string().nullable(),
  clients: z.array(z.string()),
  current: z.boolean(),
})

export const userSessionListSchema = z.array(userSessionSchema)

export type UserSession = z.infer<typeof userSessionSchema>
