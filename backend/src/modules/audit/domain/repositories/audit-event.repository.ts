import type { AuditEventType } from '../audit-event-type.js';
import type {
  AuditEvent,
  AuditEventProps,
} from '../entities/audit-event.entity.js';

export type NewAuditEvent = Omit<AuditEventProps, 'id'>;

export interface AuditEventQuery {
  types?: readonly AuditEventType[];
  userId?: string;
}

export interface AuditEventPage {
  offset: number;
  limit: number;
}

export abstract class AuditEventRepository {
  abstract append(event: NewAuditEvent): Promise<void>;
  abstract list(
    realmId: string,
    page: AuditEventPage,
    query?: AuditEventQuery,
  ): Promise<AuditEvent[]>;
  abstract count(realmId: string, query?: AuditEventQuery): Promise<number>;
  abstract forgetUser(userId: string): Promise<void>;
  abstract deleteBefore(date: Date): Promise<void>;
}
