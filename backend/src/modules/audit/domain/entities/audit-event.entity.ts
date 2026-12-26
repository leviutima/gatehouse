import type { AuditEventType } from '../audit-event-type.js';

export interface AuditEventProps {
  id: string;
  realmId: string;
  type: AuditEventType;
  actorId: string | null;
  actorName: string | null;
  actorRealm: string | null;
  userId: string | null;
  userName: string | null;
  subject: string | null;
  clientId: string | null;
  details: readonly string[];
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: Date;
}

export type AuditEvent = Readonly<AuditEventProps>;
