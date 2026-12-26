import type { AuditEvent as AuditEventRow } from '../../../../generated/prisma/client.js';
import type { AuditEventType } from '../../domain/audit-event-type.js';
import type { AuditEvent } from '../../domain/entities/audit-event.entity.js';

export const AuditEventMapper = {
  toDomain(row: AuditEventRow): AuditEvent {
    return { ...row, type: row.type as AuditEventType };
  },
};
