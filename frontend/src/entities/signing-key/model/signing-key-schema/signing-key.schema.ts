import { z } from 'zod'

export const signingKeySchema = z.object({
  kid: z.string(),
  algorithm: z.string(),
  status: z.enum(['ACTIVE', 'PASSIVE']),
  createdAt: z.string(),
  retireAt: z.string().nullable(),
})

export const signingKeyListSchema = z.array(signingKeySchema)

export type SigningKey = z.infer<typeof signingKeySchema>
