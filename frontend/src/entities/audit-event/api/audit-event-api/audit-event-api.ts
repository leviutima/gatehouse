import { AxiosHeaders } from 'axios'
import { z } from 'zod'
import { adminHttp } from '@/shared/api'
import { auditEventListSchema } from '../../model/audit-event-schema/audit-event.schema.ts'
import type { AuditEvent } from '../../model/audit-event-schema/audit-event.schema.ts'
import type { AuditCategory } from '../../model/audit-event-type/audit-event-type.ts'

export interface AuditEventPage {
  offset: number
  limit: number
  category?: AuditCategory
  userId?: string
}

export interface AuditEventList {
  events: AuditEvent[]
  total: number
}

const totalSchema = z.coerce.number().int().min(0)

export async function listAuditEvents(
  realm: string,
  page: AuditEventPage,
): Promise<AuditEventList> {
  const response = await adminHttp.get<unknown>(
    `/admin/realms/${encodeURIComponent(realm)}/audit`,
    { params: page },
  )
  return {
    events: auditEventListSchema.parse(response.data),
    total: totalSchema.parse(
      AxiosHeaders.from(response.headers as AxiosHeaders).get('x-total-count'),
    ),
  }
}
