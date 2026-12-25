import { z } from 'zod'

export const auditEventSchema = z.object({
  id: z.string(),
  type: z.string(),
  category: z.string(),
  actor: z
    .object({ id: z.string().nullable(), name: z.string().nullable(), realm: z.string() })
    .nullable(),
  user: z.object({ id: z.string(), name: z.string().nullable() }).nullable(),
  subject: z.string().nullable(),
  clientId: z.string().nullable(),
  details: z.array(z.string()),
  ipAddress: z.string().nullable(),
  userAgent: z.string().nullable(),
  createdAt: z.string(),
})

export const auditEventListSchema = z.array(auditEventSchema)

export type AuditEvent = z.infer<typeof auditEventSchema>
