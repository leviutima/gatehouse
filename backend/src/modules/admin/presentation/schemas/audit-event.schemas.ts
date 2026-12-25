import { z } from 'zod';
import {
  AUDIT_CATEGORIES,
  AUDIT_EVENT_TYPES,
  auditCategoryOf,
} from '../../../audit/domain/audit-event-type.js';
import type { AuditEvent } from '../../../audit/domain/entities/audit-event.entity.js';

export const listAuditEventsQuerySchema = z.object({
  offset: z.coerce.number().int().min(0).default(0),
  limit: z.coerce.number().int().min(1).max(200).default(50),
  category: z.enum(AUDIT_CATEGORIES).optional(),
  userId: z.uuid().optional().meta({
    description: 'Events made by this user or about this user',
  }),
});

export type ListAuditEventsQuery = z.infer<typeof listAuditEventsQuerySchema>;

export const auditEventResponseSchema = z.object({
  id: z.uuid(),
  type: z.enum(AUDIT_EVENT_TYPES),
  category: z.enum(AUDIT_CATEGORIES),
  actor: z
    .object({
      id: z.uuid().nullable(),
      name: z.string().nullable(),
      realm: z.string(),
    })
    .nullable()
    .meta({
      description:
        'Who did it. Null when a sign-in used an identifier that no user has.',
    }),
  user: z
    .object({ id: z.uuid(), name: z.string().nullable() })
    .nullable()
    .meta({ description: 'The user it happened to' }),
  subject: z.string().nullable().meta({
    description: 'The client, role, realm or key it happened to',
  }),
  clientId: z.string().nullable(),
  details: z.array(z.string()),
  ipAddress: z.string().nullable(),
  userAgent: z.string().nullable(),
  createdAt: z.iso.datetime(),
});

export const auditEventListResponseSchema = z.array(auditEventResponseSchema);

export type AuditEventResponse = z.infer<typeof auditEventResponseSchema>;

export function toAuditEventResponse(event: AuditEvent): AuditEventResponse {
  return {
    id: event.id,
    type: event.type,
    category: auditCategoryOf(event.type),
    actor: event.actorRealm
      ? { id: event.actorId, name: event.actorName, realm: event.actorRealm }
      : null,
    user: event.userId ? { id: event.userId, name: event.userName } : null,
    subject: event.subject,
    clientId: event.clientId,
    details: [...event.details],
    ipAddress: event.ipAddress,
    userAgent: event.userAgent,
    createdAt: event.createdAt.toISOString(),
  };
}
