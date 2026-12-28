import {
  auditCategoryOf,
  type AuditEventType,
} from '../../audit/domain/audit-event-type.js';

export interface AuditPosition {
  createdAt: Date;
  eventId: string;
}

export interface PendingAuditEvent {
  id: string;
  type: AuditEventType;
  realm: string;
  userId: string | null;
  actorId: string | null;
  clientId: string | null;
  createdAt: Date;
}

export interface ForwardedEvent {
  id: string;
  type: AuditEventType;
  at: Date;
  data: Record<string, string | null>;
}

export function toForwardedEvent({
  id,
  type,
  realm,
  userId,
  actorId,
  clientId,
  createdAt,
}: PendingAuditEvent): ForwardedEvent {
  return {
    id,
    type,
    at: createdAt,
    data: { category: auditCategoryOf(type), realm, userId, actorId, clientId },
  };
}
