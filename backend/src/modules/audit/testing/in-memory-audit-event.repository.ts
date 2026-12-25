import type { AuditEvent } from '../domain/entities/audit-event.entity.js';
import {
  AuditEventPage,
  AuditEventQuery,
  AuditEventRepository,
  NewAuditEvent,
} from '../domain/repositories/audit-event.repository.js';

export class InMemoryAuditEventRepository extends AuditEventRepository {
  events: AuditEvent[] = [];

  append(event: NewAuditEvent): Promise<void> {
    this.events.push({ id: `event-${this.events.length + 1}`, ...event });
    return Promise.resolve();
  }

  list(
    realmId: string,
    { offset, limit }: AuditEventPage,
    query: AuditEventQuery = {},
  ): Promise<AuditEvent[]> {
    return Promise.resolve(
      this.matching(realmId, query)
        .toReversed()
        .slice(offset, offset + limit),
    );
  }

  count(realmId: string, query: AuditEventQuery = {}): Promise<number> {
    return Promise.resolve(this.matching(realmId, query).length);
  }

  forgetUser(userId: string): Promise<void> {
    this.events = this.events.map((event) => ({
      ...event,
      ...(event.userId === userId ? { userName: null } : {}),
      ...(event.actorId === userId ||
      (event.userId === userId && event.actorId === null)
        ? { actorName: null, ipAddress: null, userAgent: null }
        : {}),
    }));
    return Promise.resolve();
  }

  deleteBefore(date: Date): Promise<void> {
    this.events = this.events.filter((event) => event.createdAt >= date);
    return Promise.resolve();
  }

  private matching(
    realmId: string,
    { types, userId }: AuditEventQuery,
  ): AuditEvent[] {
    return this.events.filter(
      (event) =>
        event.realmId === realmId &&
        (!types || types.includes(event.type)) &&
        (!userId || event.userId === userId || event.actorId === userId),
    );
  }
}
